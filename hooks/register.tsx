import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Folder, Piece, Prompt } from '../types'
import { cut, fromEnglish, labelsFromEnglish, languageFrom, toEnglish, wordsOf } from './translate'

const language = atom({ plugin: 'en-route', key: 'language' } as const, null)
const pending = atom({ plugin: 'en-route', key: 'pending' } as const, [])
const prompts = { plugin: 'en-route', key: 'prompts' } as const
const pieces = { plugin: 'en-route', key: 'pieces' } as const
const showsEnglish = { plugin: 'en-route', key: 'showsEnglish' } as const
const labels = { plugin: 'en-route', key: 'labels' } as const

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

// transcript：跟着对话记录一起存，重新打开这个对话时译文还在
const savePrompt = ($: EngineInterface, text: string, prompt: Prompt) =>
  update($, { ...prompts, id: promptIdOf(text) }, () => prompt, { lasts: 'transcript' })

async function translatePiece($: EngineInterface, english: string) {
  const to = await read($, language)
  const piece = { ...pieces, id: idOf(english) }

  if (to === null || (await read($, piece))?.status === 'done') {
    return
  }

  await update($, pending, list => [...new Set([...list, english])], { lasts: 'transcript' })
  // “翻译中”不存进对话记录，否则中途关掉应用，重开后会一直停在这里
  await update($, piece, (): Piece => ({ status: 'running', translated: '' }))

  let result: Piece
  try {
    result = { status: 'done', translated: await fromEnglish($, english, to) }
  } catch {
    result = { status: 'failed', translated: '' }
  }

  await update($, piece, () => result, { lasts: 'transcript' })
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

    const translation = await toEnglish($, e.text)
    const to = folder.language ?? translation?.language

    // 打的是英文又没选过语言，就还用这个对话之前的
    if (to) {
      await update($, language, () => to, { lasts: 'transcript' })
    }

    if (translation === null) {
      return next(e)
    }

    const { english } = translation
    const prompt = { typed: e.text, english, showsEnglish: false }
    // 有的界面按你打的字画这一行，有的按英文画，两种都要认得
    await savePrompt($, e.text, prompt)
    await savePrompt($, english, prompt)

    // 只换成英文，不附带任何提示：Claude 不知道有翻译，看到英文自然就用英文
    return next({ ...e, text: english })
  }).catch(($, e, next) => {
    $.ui.toast('en-route: could not translate, sent as typed')

    return next(e)
  })

  // 自己发的消息仍显示原文，按 EN 看 Claude 实际收到的英文
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const known = await read($, { ...prompts, id: promptIdOf(e.props.text) })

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
    const known = await Promise.all(written.map(piece => read($, { ...pieces, id: idOf(piece) })))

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
    const view = { ...showsEnglish, id: idOf(e.props.text) }
    const isEnglish = (await read($, view)) ?? false
    const text = isEnglish ? e.props.text : translated
    // “↻”是有几段没译成，按一下重译；“…”是还在译
    const hasFailed = known.some(one => one?.status === 'failed')
    const label = isEnglish ? to.label : isWhole ? 'EN' : `${to.label} ${hasFailed ? '↻' : '…'}`

    const press = () =>
      isEnglish || isWhole
        ? update($, view, was => !was, { lasts: 'transcript' })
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
    await Promise.all(
      texts.map((text, index) => update($, { ...labels, id: idOf(text) }, () => translated[index]!, { lasts: 'transcript' })),
    )

    const ran = await next(e)
    if (ran.deny !== undefined || ran.isError) {
      return ran
    }

    // 不在选项里的，是你自己打的字，也译成英文
    const inEnglish = async (answer: string) =>
      texts.includes(answer) ? answer : ((await toEnglish($, answer))?.english ?? answer)
    const answers = Object.fromEntries(
      await Promise.all(
        Object.entries(ran.result.answers as Record<string, string | string[]>).map(async ([question, answer]) => [
          question,
          // 多选的答案要拼成一个字符串，用逗号隔开
          Array.isArray(answer) ? (await Promise.all(answer.map(inEnglish))).join(', ') : await inEnglish(answer),
        ]),
      ),
    )

    return { result: { ...ran.result, answers } }
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AskUserQuestion' }, async ($, e, next) => {
    const shown = async (text: string) => (await read($, { ...labels, id: idOf(text) })) ?? text
    const questions = await Promise.all(
      (e.props.questions as Question[]).map(async one => {
        const header = await shown(one.header)

        return {
          ...one,
          question: await shown(one.question),
          // 标题最多 12 个字符，超了整个框都会退回英文
          header: header.length > 12 ? one.header : header,
          options: await Promise.all(
            one.options.map(async option => ({
              ...option,
              label: await shown(option.label),
              ...(option.description && { description: await shown(option.description) }),
            })),
          ),
        }
      }),
    )

    return next({ ...e, props: { ...e.props, questions } })
  })
}
