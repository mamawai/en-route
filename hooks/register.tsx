import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Language, Prompt, Reply } from '../types'
import { fromEnglish, languageFrom, toEnglish, wordsOf } from './translate'

const isOn = atom({ plugin: 'en-route', key: 'isOn' } as const, true)
const isFixed = atom({ plugin: 'en-route', key: 'isFixed' } as const, false)
const language = atom({ plugin: 'en-route', key: 'language' } as const, null)
const pending = atom({ plugin: 'en-route', key: 'pending' } as const, [])
const prompts = { plugin: 'en-route', key: 'prompts' } as const
const replies = { plugin: 'en-route', key: 'replies' } as const

// 人发来的消息：终端、手机或网页、桌面端。后台通知和别的会话发来的不译
const PERSON = ['composer', 'bridge', 'sdk']

const WORK_IN_ENGLISH = `# Language
The person may write in another language: a translation layer puts their messages into English before you see them, and puts your replies into their language. So think, work and write your replies in English, whatever language earlier messages, files or instructions are in. A note beside their message names the few texts to write in their language yourself. Never mention the translation.
Text in quotation marks reaches you exactly as they typed it, because it is often wording to use as is.
This covers the conversation only. For anything you write into files, commits or other products of the work, use the language they ask for or the one the project already uses.`

// 跟着每条消息发给 Claude，人看不到。工作中的说明、命令描述、清单和摘要框由应用自己画，插件译不到，让 Claude 直接写。
// 选择框也译不到，但用英文：选中的答案会原样回到 Claude 那里
const noteFor = ({ name }: Language) =>
  `The person reads ${name}. Write the reply that ends your turn in English, because it is translated for them. The app shows these as you wrote them, so write them directly in ${name}: the short notes between tool calls, the description of a command, the task list and the end-of-turn summary box. Write question popups in English, with short and simple wording: the question, the options and their descriptions. Everything they do not see stays in English too: your thinking, searches and prompts for subagents.`

// 关掉后也要说一声，不然 Claude 会照着前面的要求继续写英文，却没人译
const NOTE_WHEN_OFF =
  'The translation layer is off for now: this message is exactly as the person typed it, and they see what you write as it is. Write everything addressed to them in the language of their message.'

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

const saveReply = ($: EngineInterface, english: string, reply: Reply) =>
  update($, { ...replies, id: idOf(english) }, () => reply, { lasts: 'transcript' })

async function translateReply($: EngineInterface, english: string) {
  const to = await read($, language)
  const known = await read($, { ...replies, id: idOf(english) })

  if (to === null || known?.status === 'done') {
    return
  }

  await update($, pending, list => [...new Set([...list, english])], { lasts: 'transcript' })
  // “翻译中”不存进对话记录，否则中途关掉应用，重开后会一直停在这里
  await update($, { ...replies, id: idOf(english) }, (): Reply => ({ status: 'running', translated: '', showsEnglish: false }))

  try {
    const translated = await fromEnglish($, english, to)
    await saveReply($, english, { status: 'done', translated, showsEnglish: false })
  } catch {
    await saveReply($, english, { status: 'failed', translated: '', showsEnglish: true })
  }

  await update($, pending, list => list.filter(one => one !== english), { lasts: 'transcript' })
}

export const register: Register = on => {
  // 插件重新加载、应用重开时都会走到这里：接着译上次没译完的
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'en',
      description: 'Choose the language of the replies (recommended), such as /en cn or /en jp. /en alone turns translation on or off',
      argumentHint: '[cn | jp | any language | auto]',
    })

    for (const english of await read($, pending)) {
      $.clock.after(1, () => void translateReply($, english))
    }

    return next(e)
  })

  // /en 开或关；/en cn 固定回复的语言；/en auto 恢复成跟着输入走
  on('command.run', { command: 'en' }, async ($, e) => {
    const typed = e.args.trim()

    if (typed === '') {
      const isNowOn = await update($, isOn, was => !was, { lasts: 'transcript' })
      const tip = isNowOn && !(await read($, isFixed)) ? '. Tip: choose your language, such as /en cn or /en jp' : ''

      return { text: `translation is ${isNowOn ? 'on' : 'off'}${tip}`, isTextDisplayOnly: true }
    }

    const isAuto = typed.toLowerCase() === 'auto'
    const chosen = isAuto ? null : await languageFrom($, typed)

    if (!isAuto && chosen === null) {
      return { text: `"${typed}" is not a language I know, nothing changed`, isTextDisplayOnly: true }
    }

    if (chosen !== null) {
      await update($, language, () => chosen, { lasts: 'transcript' })
    }
    await update($, isFixed, () => !isAuto, { lasts: 'transcript' })
    await update($, isOn, () => true, { lasts: 'transcript' })

    return {
      text: `translation is on, replies ${chosen ? `in ${chosen.label}` : 'in the language you write in'}`,
      isTextDisplayOnly: true,
    }
  }).catch(() => ({ text: 'could not reach Haiku, nothing changed', isTextDisplayOnly: true }))

  on('prompt.compose', async ($, e, next) => {
    const { sections } = await next(e)

    return {
      sections: [...sections, { id: 'en-route:language', text: WORK_IN_ENGLISH, scope: 'session' }],
    }
  })

  // 输入：任意语言 → 英文，顺便记下这个人用的语言
  on('prompt.submit', async ($, e, next) => {
    if (e.command || e.isMeta || !PERSON.includes(e.origin.kind)) {
      return next(e)
    }

    if (!(await read($, isOn))) {
      return next({ ...e, context: [...(e.context ?? []), NOTE_WHEN_OFF] })
    }

    const translation = await toEnglish($, e.text)
    const english = translation?.english ?? e.text
    const written = (await read($, isFixed)) ? undefined : translation?.language
    const to = written ?? (await read($, language))

    if (to === null) {
      return next(e)
    }

    if (translation !== null) {
      const prompt = { typed: e.text, english, showsEnglish: false }
      await update($, language, () => to, { lasts: 'transcript' })
      // 有的界面按你打的字画这一行，有的按英文画，两种都要认得
      await savePrompt($, e.text, prompt)
      await savePrompt($, english, prompt)
    }

    return next({ ...e, text: english, context: [...(e.context ?? []), noteFor(to)] })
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

  // 输出：Claude 每写完一段就送去译，不耽误它接着干活
  on('turn.step', async function* ($, e, next) {
    const isTranslating = e.agentId === undefined && (await read($, isOn))
    const blocks = new Map<number, string>()
    const send = () => {
      for (const text of blocks.values()) {
        $.clock.after(1, () => void translateReply($, text))
      }
      blocks.clear()
    }

    for await (const chunk of next(e)) {
      if (chunk.kind === 'text' && isTranslating) {
        blocks.set(chunk.index, (blocks.get(chunk.index) ?? '') + chunk.text)
      }
      // 开始调用工具，说明前面那段话已经写完
      if (chunk.kind === 'tool') {
        send()
      }
      yield chunk
    }

    send()
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const to = await read($, language)
    const known = await read($, { ...replies, id: idOf(e.props.text) })

    // 没送去译过的（还在往外写的、装插件之前的），或者译文和原文一样的，照原样显示
    if (to === null || known === undefined || wordsOf(known.translated) === wordsOf(e.props.text)) {
      return next(e)
    }

    const { Box, Button } = $.ui.resolve(e)
    const isTranslated = known.status === 'done' && !known.showsEnglish
    const text = isTranslated ? known.translated : e.props.text
    const label = known.status === 'running' ? `${to.label} …` : isTranslated ? 'EN' : to.label

    // 失败了，或者一直停在“翻译中”，按一下重新译
    const press = () =>
      known.status === 'done'
        ? saveReply($, e.props.text, { ...known, showsEnglish: !known.showsEnglish })
        : translateReply($, e.props.text)

    return (
      <Box flexDirection="column">
        {await next({ ...e, props: { ...e.props, text } })}
        <Box>
          <Button key="en-route-reply" label={label} dimColor onPress={press} />
        </Box>
      </Box>
    )
  })
}
