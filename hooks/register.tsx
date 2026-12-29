import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Bucket, Folder, Kept, Piece, Prompt } from '../types'
import { cut, fromEnglish, labelsFromEnglish, languageFrom, toEnglish, wordsOf } from './translate'

const language = atom({ plugin: 'en-route', key: 'language' } as const, null)
const pending = atom({ plugin: 'en-route', key: 'pending' } as const, [])
const prompts = { plugin: 'en-route', key: 'prompts' } as const
const pieces = { plugin: 'en-route', key: 'pieces' } as const
const showsEnglish = { plugin: 'en-route', key: 'showsEnglish' } as const
const labels = { plugin: 'en-route', key: 'labels' } as const
const live = { plugin: 'en-route', key: 'live' } as const

type Question = { question: string; header: string; options: { label: string; description?: string }[] }

// 人发来的消息：终端、手机或网页、桌面端。后台通知和别的会话发来的不译
const PERSON = ['composer', 'bridge', 'sdk']

// /en 的设置记在项目目录上：在这里开过，新开的对话也生效；没开过的目录是关的
const folderOf = async ($: EngineInterface) =>
  ((await $.store.get(await $.session.root())) as Folder | undefined) ?? { isOn: false, language: null }

const saveFolder = async ($: EngineInterface, folder: Folder) => $.store.set(await $.session.root(), folder)

function idOf(text: string): string {
  let hash = 5381n

  for (const char of text.trim()) {
    hash = (hash * 33n + BigInt(char.codePointAt(0)!)) & 0xffffffffffffffffn
  }

  return hash.toString(36)
}

// 桌面端画带粘贴内容的消息时会去掉粘贴标记，空行也和原文不同，所以认消息时都不算
const withoutPasteTags = (text: string) => text.replace(/\n?<\/?pasted_content[^>]*>/g, '')
const promptIdOf = (text: string) => idOf(withoutPasteTags(text).replace(/\s+/g, ''))

// 桌面端有时会在消息开头加几段英文提醒，比如“某个后台会话还在运行”。那是写给 Claude 看的，不是人打的字
const REMINDERS = /^(?:\s*<system-reminder>[\s\S]*?<\/system-reminder>)+\s*/

// Claude Code 最多替一个插件随对话保存 256 个值、共 40 万字符，再多就报错，后面的译文全都出不来。
// 所以屏幕上用的放在内存里，随对话保存的那一份装进 40 个桶，桶满了丢掉最早的
const BUCKETS = { prompts: 10, pieces: 25, showsEnglish: 2, labels: 3 }
const BUCKET_SIZE = 9_000

// 下面三个函数，Claude Code 要求直接写明读写哪个值、存不存，所以四种各写一遍
function readSaved($: EngineInterface, kind: keyof Kept, id: string): Promise<unknown> {
  switch (kind) {
    case 'prompts':
      return read($, { ...prompts, id })
    case 'pieces':
      return read($, { ...pieces, id })
    case 'showsEnglish':
      return read($, { ...showsEnglish, id })
    case 'labels':
      return read($, { ...labels, id })
  }
}

// lasts: 'transcript' 是跟着对话记录一起存，重新打开这个对话时译文还在
function writeSaved($: EngineInterface, kind: keyof Kept, id: string, change: (value: unknown) => never): Promise<unknown> {
  switch (kind) {
    case 'prompts':
      return update($, { ...prompts, id }, change, { lasts: 'transcript' })
    case 'pieces':
      return update($, { ...pieces, id }, change, { lasts: 'transcript' })
    case 'showsEnglish':
      return update($, { ...showsEnglish, id }, change, { lasts: 'transcript' })
    case 'labels':
      return update($, { ...labels, id }, change, { lasts: 'transcript' })
  }
}

// 不带 lasts 再写一次，就让出了名额，以后也不会再送回来
function release($: EngineInterface, kind: keyof Kept, id: string): Promise<unknown> {
  switch (kind) {
    case 'prompts':
      return update($, { ...prompts, id }, value => value!)
    case 'pieces':
      return update($, { ...pieces, id }, value => value!)
    case 'showsEnglish':
      return update($, { ...showsEnglish, id }, value => value!)
    case 'labels':
      return update($, { ...labels, id }, value => value!)
  }
}

const bucketOf = (kind: keyof Kept, id: string) =>
  `bucket${[...id].reduce((sum, char) => sum + char.codePointAt(0)!, 0) % BUCKETS[kind]}`

// 只在内存里记住
const remember = <K extends keyof Kept>($: EngineInterface, kind: K, id: string, value: Kept[K]) =>
  update($, { ...live, id: `${kind}:${id}` }, () => value)

// 记住，并且随对话保存
async function keep<K extends keyof Kept>($: EngineInterface, kind: K, id: string, value: Kept[K]) {
  await remember($, kind, id, value)
  await writeSaved($, kind, bucketOf(kind, id), bucket => {
    const all: Bucket<K> = [...((bucket ?? []) as Bucket<K>).filter(([one]) => one !== id), [id, value]]
    while (JSON.stringify(all).length > BUCKET_SIZE) all.shift()

    return all as never
  })
}

async function recall<K extends keyof Kept>($: EngineInterface, kind: K, id: string): Promise<Kept[K] | undefined> {
  const shown = (await read($, { ...live, id: `${kind}:${id}` })) as Kept[K] | undefined

  if (shown !== undefined) {
    return shown
  }

  const bucket = (await readSaved($, kind, bucketOf(kind, id))) as Bucket<K> | undefined

  return bucket?.find(([one]) => one === id)?.[1]
}

const savePrompt = ($: EngineInterface, text: string, prompt: Prompt) => keep($, 'prompts', promptIdOf(text), prompt)

async function translatePiece($: EngineInterface, english: string) {
  const to = await read($, language)
  const id = idOf(english)

  if (to === null || (await recall($, 'pieces', id))?.status === 'done') {
    return
  }

  await update($, pending, list => [...new Set([...list, english])], { lasts: 'transcript' })
  // “翻译中”不存进对话记录，否则中途关掉应用，重开后会一直停在这里
  await remember($, 'pieces', id, { status: 'running', translated: '' })

  let result: Piece
  try {
    result = { status: 'done', translated: await fromEnglish($, english, to) }
  } catch {
    result = { status: 'failed', translated: '' }
  }

  await keep($, 'pieces', id, result)
  await update($, pending, list => list.filter(one => one !== english), { lasts: 'transcript' })
}

// 一条回复切成的所有段
const piecesOf = (reply: string) => {
  const { closed, open } = cut(reply)

  return [...closed, open].filter(piece => piece.trim() !== '')
}

export const register: Register = on => {
  // 刚运行过 /en，它留在对话里的那几行还没清空
  let isHidingCommand = false
  // 旧版本留下的，等着搬进桶里
  const old: [keyof Kept, string, Kept[keyof Kept]][] = []

  // 插件重新加载、应用重开时都会走到这里：接着译上次没译完的
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'en',
      description: 'Translate in this folder: choose your language, such as /en cn or /en jp. /en alone turns it on or off',
      argumentHint: '[cn | jp | any language | auto]',
    })

    for (const english of await read($, pending)) {
      $.clock.after(1, () => void translatePiece($, english))
    }

    return next(e)
  })

  // 0.3.1 和更早的版本一条占一个名额。重新打开那样的对话时，存过的会一条条送回来，把它们搬进桶里
  on('state.set', { plugin: 'en-route', key: ['prompts', 'pieces', 'showsEnglish', 'labels'] }, ($, e, next) => {
    if (!Array.isArray(e.value) && old.push([e.key, e.id, e.value]) === 1) {
      $.clock.after(1, async () => {
        const moving = old.splice(0)
        for (const [kind, id] of moving) {
          await release($, kind, id)
        }
        for (const [kind, id, value] of moving) {
          await keep($, kind, id, value)
        }
      })
    }

    return next(e)
  })

  // /en 这条命令本身也不让 Claude 看到：存进对话之前清空
  on('session.append', { door: 'command' }, ($, e, next) => {
    if (!isHidingCommand) {
      return next(e)
    }

    // 先存一行说明，再存命令本身；看到命令就到头了
    isHidingCommand = !JSON.stringify(e.message.content).includes('<command-name>/en<')

    return next({ ...e, message: { ...e.message, content: [] } })
  })

  // /en 开或关；/en cn 固定回复的语言；/en auto 恢复成跟着输入走
  on('command.run', { command: 'en' }, async ($, e) => {
    const typed = e.args.trim()
    isHidingCommand = true

    const isAuto = typed.toLowerCase() === 'auto'
    let folder = await folderOf($)

    if (typed === '') {
      folder = { ...folder, isOn: !folder.isOn }
    } else {
      folder = { isOn: true, language: isAuto ? null : await languageFrom($, typed) }

      if (!isAuto && folder.language === null) {
        return { text: `"${typed}" is not a language I know, nothing changed`, isTextDisplayOnly: true }
      }
    }

    await saveFolder($, folder)

    if (!folder.isOn) {
      return { text: 'translation is off in this folder', isTextDisplayOnly: true }
    }

    return {
      text: folder.language
        ? `translation is on in this folder, replies in ${folder.language.label}`
        : 'translation is on in this folder, replies in the language you write in. Tip: choose one, such as /en cn or /en jp',
      isTextDisplayOnly: true,
    }
  }).catch(() => ({ text: 'could not reach Haiku, nothing changed', isTextDisplayOnly: true }))

  // 输入：任意语言 → 英文，顺便记下这个人用的语言
  on('prompt.submit', async ($, e, next) => {
    const folder = await folderOf($)

    if (e.command || e.isMeta || !PERSON.includes(e.origin.kind) || !folder.isOn) {
      return next(e)
    }

    // 提醒不译，原样放回开头
    const reminders = e.text.match(REMINDERS)?.[0] ?? ''
    const typed = e.text.slice(reminders.length)

    const translation = await toEnglish($, typed)
    const to = folder.language ?? translation?.language

    // 打的是英文又没选过语言，就还用这个对话之前的
    if (to) {
      await update($, language, () => to, { lasts: 'transcript' })
    }

    if (translation === null) {
      return next(e)
    }

    const { english } = translation
    const prompt = { typed, english, showsEnglish: false }
    // 有的界面按你打的字画这一行，有的按英文画，两种都要认得
    await savePrompt($, typed, prompt)
    await savePrompt($, english, prompt)

    // 只换成英文，不附带任何提示：Claude 不知道有翻译，看到英文自然就用英文
    return next({ ...e, text: reminders + english })
  }).catch(($, e, next) => {
    $.ui.toast('en-route: could not translate, sent as typed')

    return next(e)
  })

  // 自己发的消息仍显示原文，按 EN 看 Claude 实际收到的英文
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const known = await recall($, 'prompts', promptIdOf(e.props.text))

    if (known === undefined) {
      return next(e)
    }

    const { Box, Button } = $.ui.resolve(e)
    const text = withoutPasteTags(known.showsEnglish ? known.english : known.typed)
    const to = await read($, language)

    return (
      <Box flexDirection="column">
        {await next({ ...e, props: { ...e.props, text } })}
        <Box justifyContent="flex-end">
          <Button
            key="en-route-prompt"
            label={known.showsEnglish ? (to?.label ?? 'Original') : 'EN'}
            dimColor
            onPress={() => savePrompt($, e.props.text, { ...known, showsEnglish: !known.showsEnglish })}
          />
        </Box>
      </Box>
    )
  })

  // 输出：Claude 自然地写，每写完一段就送去译一段，不耽误它接着写
  on('turn.step', async function* ($, e, next) {
    const isTranslating = e.agentId === undefined && (await folderOf($)).isOn
    const texts = new Map<number, string>()
    const sent = new Set<string>()
    const send = (written: string[]) => {
      for (const piece of written.filter(one => !sent.has(one))) {
        sent.add(piece)
        $.clock.after(1, () => void translatePiece($, piece))
      }
    }
    const finish = () => {
      for (const text of texts.values()) {
        send(piecesOf(text))
      }
      texts.clear()
    }

    for await (const chunk of next(e)) {
      if (chunk.kind === 'text' && isTranslating) {
        const text = (texts.get(chunk.index) ?? '') + chunk.text
        texts.set(chunk.index, text)
        // 有换行才可能刚写完一段
        if (chunk.text.includes('\n')) {
          send(cut(text).closed)
        }
      }
      // 开始调用工具，说明前面那段话已经写完
      if (chunk.kind === 'tool') {
        finish()
      }
      yield chunk
    }

    finish()
  })

  // 译好的段显示译文，还没译好的先显示英文
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const to = await read($, language)
    const written = piecesOf(e.props.text)
    const known = await Promise.all(written.map(piece => recall($, 'pieces', idOf(piece))))

    // 装插件之前的，或者第一段还没写完的
    if (to === null || known.every(one => one === undefined)) {
      return next(e)
    }

    const translated = written.map((piece, index) => known[index]?.translated || piece).join('\n\n')
    const isWhole = known.every(one => one?.status === 'done')

    // 本来就是这种语言，没什么可切换的
    if (isWhole && wordsOf(translated) === wordsOf(e.props.text)) {
      return next(e)
    }

    const { Box, Button } = $.ui.resolve(e)
    const isEnglish = (await recall($, 'showsEnglish', idOf(e.props.text))) ?? false
    const text = isEnglish ? e.props.text : translated
    // “↻”是有几段没译成，按一下重译；“…”是还在译
    const hasFailed = known.some(one => one?.status === 'failed')
    const label = isEnglish ? to.label : isWhole ? 'EN' : `${to.label} ${hasFailed ? '↻' : '…'}`

    const press = () =>
      isEnglish || isWhole
        ? keep($, 'showsEnglish', idOf(e.props.text), !isEnglish)
        : Promise.all(written.map(piece => translatePiece($, piece)))

    return (
      <Box flexDirection="column">
        {await next({ ...e, props: { ...e.props, text } })}
        <Box>
          <Button key="en-route-reply" label={label} dimColor onPress={press} />
        </Box>
      </Box>
    )
  })

  // 选择框：先译好再弹出。只换屏幕上的字，问题和你选的答案，Claude 看到的一直是英文
  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    const to = await read($, language)

    if (to === null || !(await folderOf($)).isOn) {
      return next(e)
    }

    const parts = (e.questions as Question[]).flatMap(one => [
      one.question,
      one.header,
      ...one.options.flatMap(option => [option.label, option.description ?? '']),
    ])
    const texts = [...new Set(parts)].filter(text => text !== '')
    const translated = await labelsFromEnglish($, texts, to)
    await Promise.all(texts.map((text, index) => keep($, 'labels', idOf(text), translated[index]!)))

    const ran = await next(e)
    if (ran.deny !== undefined || ran.isError) {
      return ran
    }

    const answers = Object.fromEntries(
      await Promise.all(
        Object.entries(ran.result.answers as Record<string, string | string[]>).map(async ([question, given]) => {
          // 多选的答案，桌面端给数组，终端给逗号隔开的字符串。Claude Code 只收字符串
          const answer = Array.isArray(given) ? given.join(', ') : given
          const { options } = (e.questions as Question[]).find(one => one.question === question)!
          // 摘掉勾选的选项，剩下的是你自己打的字，只译这一段
          const typed = options
            .reduce((rest, { label }) => rest.replace(`, ${label}, `, ', '), `, ${answer}, `)
            .slice(2, -2)
          const translation = await toEnglish($, typed)

          return [question, translation ? answer.replace(typed, () => translation.english) : answer]
        }),
      ),
    )

    return { result: { ...ran.result, answers } }
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AskUserQuestion' }, async ($, e, next) => {
    const shown = async (text: string) => (await recall($, 'labels', idOf(text))) ?? text
    const questions = await Promise.all(
      (e.props.questions as Question[]).map(async one => {
        const header = await shown(one.header)

        return {
          ...one,
          question: await shown(one.question),
          // 标题最多 12 个字符，超了整个框都会退回英文
          header: header.length > 12 ? one.header : header,
          options: await Promise.all(
            one.options.map(async option => {
              const label = await shown(option.label)
              const description = await shown(option.description ?? '')

              if (e.surface !== 'terminal') {
                return { ...option, label, ...(description && { description }) }
              }

              // 终端不让改选项的名字，一改整个框都会退回英文，所以把译名写在说明的开头
              const beside = [label !== option.label && label, description].filter(Boolean).join(': ')

              return { ...option, ...(beside && { description: beside }) }
            }),
          ),
        }
      }),
    )

    return next({ ...e, props: { ...e.props, questions } })
  })
}
