import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'
import type { On } from 'claude-code'

const usage = { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }
const chinese = { language: 'Simplified Chinese', label: '中文' }

// 代替 Haiku：按收到的原文给出译文，数组表示每问一次给下一个；没准备的一律当作调用失败
function haiku(on: On, answers: Record<string, string | object | (string | Promise<string>)[]>) {
  const asked: string[] = []
  on('model.complete', async (_, e) => {
    const text = (e.prompt.match(/<(message|reply|texts)>\n([\s\S]*)\n<\/\1>/)?.[2] ?? e.prompt).trim()
    asked.push(text)
    const prepared = answers[text]
    const answer = Array.isArray(prepared) ? await prepared.shift() : prepared

    return {
      value:
        answer === undefined
          ? { isAnswered: false, reason: 'aborted', usage }
          : { isAnswered: true, text: typeof answer === 'string' ? answer : JSON.stringify(answer), usage },
    }
  })

  return asked
}

const typed = { wait: false, origin: { kind: 'composer' as const } }

// 代替引擎：原样收下消息，把每行画成一段文字。翻译默认已经在 /work 里打开
function engine(on: On, folders: Record<string, unknown> = { '/work': { isOn: true, language: null } }, root = '/work') {
  mock.store(on, folders)
  on('session.root', () => ({ value: root }))
  on('prompt.submit', (_, e) => ({ text: e.text, context: e.context }))
  on('ui.toast', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'en' } }))
  on('ui.render', { component: ['UserMessage', 'AssistantMessage'] }, ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>{(e.props as { text: string }).text}</Text>
  })
}

const row = (component: 'UserMessage' | 'AssistantMessage', text: string) => ({
  plugin: 'en-route',
  component,
  requestId: text,
  surface: 'desktop' as const,
  props:
    component === 'UserMessage'
      ? { text, origin: { kind: 'composer' as const }, isExpanded: false }
      : { text, isFirstOfReply: true },
})

test('a prompt reaches Claude in English with code and quoted wording untouched', async ($, on) => {
  engine(on)
  haiku(on, {
    '把 ⟦1⟧ 里的按钮改成⟦2⟧': { ...chinese, english: 'Change the button in ⟦1⟧ to ⟦2⟧' },
  })

  const text = '把 `login.tsx` 里的按钮改成“登录”'
  const sent = await $.prompt.submit({ ...typed, text })
  expect(sent.text).toBe('Change the button in `login.tsx` to “登录”')

  // 界面可能按原文画这一行，也可能按英文画
  for (const drawn of [text, sent.text!]) {
    const ui = await $.ui.mount(row('UserMessage', drawn) as never)
    expect(await ui.find({ type: 'Text', text: /把 `login.tsx`/ })).toBeDefined()
    await ui.press({ key: 'en-route-prompt' })
    expect(await ui.find({ type: 'Text', text: /Change the button/ })).toBeDefined()
    await ui.unmount()
  }
})

test('a prompt with pasted text has its button too, and the paste stays as it is', async ($, on) => {
  engine(on)
  haiku(on, { '有问题\n\n⟦1⟧\n\n没翻译': { ...chinese, english: 'A problem\n\n⟦1⟧\n\nNot translated' } })

  await $.prompt.submit({
    ...typed,
    text: '有问题\n\n<pasted_content id="e280">\n粘贴的字\n</pasted_content id="e280">\n\n没翻译',
  })

  // 桌面端实际就是这样画的：没有粘贴标记，少一个空行
  const ui = await $.ui.mount(row('UserMessage', '有问题\n粘贴的字\n\n没翻译') as never)
  await ui.press({ key: 'en-route-prompt' })
  const shown = (await ui.find({ type: 'Text', text: /./ }))?.text
  expect(shown).toMatch(/^A problem\s+粘贴的字\s+Not translated$/)
  await ui.unmount()
})

test('reminders the app puts before a prompt stay as they are, and only the person’s words are translated', async ($, on) => {
  engine(on)
  haiku(on, { 改一下: { ...chinese, english: 'Change it' } })

  const reminders =
    '<system-reminder>\nThe user started "Fix it".\n</system-reminder>\n<system-reminder>\nUse `to`.\n</system-reminder>\n\n\n'
  expect((await $.prompt.submit({ ...typed, text: `${reminders}改一下` })).text).toBe(`${reminders}Change it`)

  const ui = await $.ui.mount(row('UserMessage', 'Change it') as never)
  expect(await ui.find({ type: 'Text', text: /^改一下$/ })).toBeDefined()
  await ui.unmount()
})

test('Claude gets the English and nothing else', async ($, on) => {
  engine(on)
  haiku(on, { 改一下: { ...chinese, english: 'Change it' } })

  expect(await $.prompt.submit({ ...typed, text: '改一下' })).toEqual({ text: 'Change it' })
})

test('/en turns translation off, both ways, and on again', async ($, on) => {
  engine(on)
  const asked = haiku(on, { 改一下: { ...chinese, english: 'Change it' } })
  const en = { command: 'en', args: '', origin: typed.origin } as never

  // 关掉以后来回一轮，一次都没问过 Haiku
  await reply($, on, '好的，', '改完了。', () => $.command.run(en))
  expect(asked).toEqual([])
  expect((await $.prompt.submit({ ...typed, text: '改一下' })).text).toBe('改一下')

  expect((await $.command.run(en)).text).toMatch(/^translation is on in this folder.* Tip:/)
  expect((await $.prompt.submit({ ...typed, text: '改一下' })).text).toBe('Change it')
})

test('a folder where /en was never used is left alone', async ($, on) => {
  engine(on, { '/work': { isOn: true, language: null } }, '/other')
  const asked = haiku(on, {})
  await reply($, on, 'Done. ', 'Bye.')

  expect((await $.prompt.submit({ ...typed, text: '改一下' })).text).toBe('改一下')
  expect(asked).toEqual([])
})

test('/en with a language keeps the replies in it until /en auto', async ($, on) => {
  engine(on)
  const japanese = { language: 'Japanese', label: '日本語' }
  haiku(on, {
    jp: japanese,
    xyz: { language: '', label: '' },
    改一下: { ...chinese, english: 'Change it' },
  })
  const en = (args: string) => $.command.run({ command: 'en', args, origin: typed.origin } as never)
  // 切到英文后，按钮上写的就是会译成的语言
  const languageAfterPrompt = async () => {
    await $.prompt.submit({ ...typed, text: '改一下' })
    const ui = await $.ui.mount(row('UserMessage', '改一下') as never)
    await ui.press({ key: 'en-route-prompt' })
    const label = (await ui.find({ key: 'en-route-prompt' }))?.text
    await ui.unmount()

    return label
  }

  expect((await en('jp')).text).toBe('translation is on in this folder, replies in 日本語')
  expect(await languageAfterPrompt()).toBe('日本語')

  expect((await en('xyz')).text).toMatch(/nothing changed/)
  expect(await languageAfterPrompt()).toBe('日本語')

  expect((await en('auto')).text).toMatch(/the language you write in/)
  expect(await languageAfterPrompt()).toBe('中文')
})

test('English and code-only prompts go as typed', async ($, on) => {
  engine(on)
  const asked = haiku(on, { 'looks good': { language: 'English', label: 'English', english: '' } })

  expect((await $.prompt.submit({ ...typed, text: 'looks good' })).text).toBe('looks good')
  expect((await $.prompt.submit({ ...typed, text: '`npm test`' })).text).toBe('`npm test`')
  expect(asked).toEqual(['looks good'])
})

test('a prompt that lost a kept part is translated again', async ($, on) => {
  engine(on)
  const answer = (english: string) => JSON.stringify({ ...chinese, english })
  haiku(on, { '看看 ⟦1⟧': [answer('Take a look'), answer('Take a look at ⟦1⟧')] })

  expect((await $.prompt.submit({ ...typed, text: '看看 `a.ts`' })).text).toBe('Take a look at `a.ts`')
})

test('a prompt goes as typed when Haiku fails or loses a kept part', async ($, on) => {
  engine(on)
  haiku(on, { '看看 ⟦1⟧': { ...chinese, english: 'Take a look' } })

  expect((await $.prompt.submit({ ...typed, text: '你好' })).text).toBe('你好')
  expect((await $.prompt.submit({ ...typed, text: '看看 `a.ts`' })).text).toBe('看看 `a.ts`')
})

// Claude 分两次写出一段回复，然后等译文
async function reply($: Parameters<TestBody>[0], on: On, first: string, second: string, before?: () => Promise<unknown>) {
  const clock = mock.clock(on)
  on('turn.step', async function* (_, e) {
    yield { kind: 'text', index: 0, text: first }
    yield { kind: 'text', index: 0, text: second }

    return { turnId: e.turnId, index: e.index, answer: first + second, toolUses: [], stopReason: 'end_turn', usage: null }
  })
  await before?.()
  await $.prompt.submit({ ...typed, text: '改一下' })

  for await (const _ of $.turn.step({ turnId: 't', index: 0, model: 'opus', messageCount: 1 })) {
    // 只要让它流完
  }
  await clock.advance(1)

  return clock
}

test('a reply cut off halfway is translated when the plugin starts again', async ($, on) => {
  engine(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  haiku(on, {
    改一下: { ...chinese, english: 'Change it' },
    // 第一次永远等不到译文，就像插件中途被重新加载
    'Done. Bye.': [new Promise<string>(() => {}), '完成，再见。'],
  })
  const clock = await reply($, on, 'Done. ', 'Bye.')

  const ui = await $.ui.mount(row('AssistantMessage', 'Done. Bye.') as never)
  expect((await ui.find({ key: 'en-route-reply' }))?.text).toBe('中文 …')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(1)
  expect((await ui.find({ type: 'Text', text: /./ }))?.text).toBe('完成，再见。')
  await ui.unmount()
})

test('a long reply is translated in pieces, asking again for one that lost a kept part', async ($, on) => {
  engine(on)
  const [first, second] = ['a'.repeat(1000), 'b'.repeat(1000)]
  haiku(on, {
    改一下: { ...chinese, english: 'Change it' },
    [`${first} ⟦1⟧`]: ['甲', '甲 ⟦1⟧'],
    [second]: '乙',
  })
  await reply($, on, `${first} \`a.ts\`\n\n`, second)

  const ui = await $.ui.mount(row('AssistantMessage', `${first} \`a.ts\`\n\n${second}`) as never)
  expect((await ui.find({ type: 'Text', text: /./ }))?.text).toBe('甲 `a.ts`\n\n乙')
  await ui.unmount()
})

test('a finished paragraph is translated while Claude is still writing the next one', async ($, on) => {
  engine(on)
  const clock = mock.clock(on)
  const first = 'a'.repeat(250)
  haiku(on, { 改一下: { ...chinese, english: 'Change it' }, [first]: '第一段' })
  on('turn.step', async function* (_, e) {
    yield { kind: 'text', index: 0, text: `${first}\n\n` }
    yield { kind: 'text', index: 0, text: 'The next' }

    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: null }
  })
  await $.prompt.submit({ ...typed, text: '改一下' })

  const writing = $.turn.step({ turnId: 't', index: 0, model: 'opus', messageCount: 1 })[Symbol.asyncIterator]()
  await writing.next()
  await clock.advance(1)

  const ui = await $.ui.mount(row('AssistantMessage', `${first}\n\nThe ne`) as never)
  expect((await ui.find({ type: 'Text', text: /./ }))?.text).toBe('第一段\n\nThe ne')
  expect((await ui.find({ key: 'en-route-reply' }))?.text).toBe('中文 …')
  await ui.unmount()
})

test('a reply that comes back untranslated or half translated is asked for again', async ($, on) => {
  engine(on)
  const [first, second] = ['The popup works. ', 'Your answers came back without needing any extra translation step.']
  haiku(on, {
    改一下: { ...chinese, english: 'Change it' },
    [first + second]: [first + second, `弹窗正常。${second}`, '弹窗正常。你的答案直接传回来了，不需要再翻译。'],
  })
  await reply($, on, first, second)

  const ui = await $.ui.mount(row('AssistantMessage', first + second) as never)
  expect((await ui.find({ type: 'Text', text: /./ }))?.text).toBe('弹窗正常。你的答案直接传回来了，不需要再翻译。')
  await ui.unmount()
})

test('tags that belong to the reply itself stay', async ($, on) => {
  engine(on)
  haiku(on, {
    改一下: { ...chinese, english: 'Change it' },
    '<details>More</details>': '<details>更多</details>',
  })
  await reply($, on, '<details>', 'More</details>')

  const ui = await $.ui.mount(row('AssistantMessage', '<details>More</details>') as never)
  expect((await ui.find({ type: 'Text', text: /./ }))?.text).toBe('<details>更多</details>')
  await ui.unmount()
})

test('text already in the person’s language gets no button', async ($, on) => {
  engine(on)
  haiku(on, { 改一下: { ...chinese, english: 'Change it' }, '我先看看,再改。': '我先看看，再改。' })
  await reply($, on, '我先看看,', '再改。')

  const ui = await $.ui.mount(row('AssistantMessage', '我先看看,再改。') as never)
  expect(await ui.find({ key: 'en-route-reply' })).toBeUndefined()
  await ui.unmount()
})

test('a finished reply shows translated, and the button brings the English back', async ($, on) => {
  engine(on)
  haiku(on, {
    改一下: { ...chinese, english: 'Change it' },
    'Done. See ⟦1⟧.': '<回复>\n完成，见 ⟦1⟧。\n</回复>',
  })
  await reply($, on, 'Done. ', 'See `a.ts`.')

  const ui = await $.ui.mount(row('AssistantMessage', 'Done. See `a.ts`.') as never)
  expect((await ui.find({ type: 'Text', text: /./ }))?.text).toBe('完成，见 `a.ts`。')
  await ui.press({ key: 'en-route-reply' })
  expect((await ui.find({ type: 'Text', text: /./ }))?.text).toBe('Done. See `a.ts`.')
  await ui.unmount()
})

// Claude Code 最多替插件保存 256 个值，一条消息就要记两份
test('a long conversation does not run out of room for translations', async ($, on) => {
  engine(on)
  const texts = Array.from({ length: 150 }, (_, i) => [`第${i}句`, `Sentence ${i}`] as const)
  haiku(on, Object.fromEntries(texts.map(([own, english]) => [own, { ...chinese, english }])))

  for (const [own, english] of texts) {
    expect((await $.prompt.submit({ ...typed, text: own })) as { text: string }).toMatchObject({ text: english })
  }
})

// 桌面端：答案是数组，选项的名字也能换。终端：答案是一个字符串，名字不能换，译名写在说明里
const popups = [
  {
    surface: 'desktop' as const,
    answer: ['Blue', '绿的也行'],
    options: [
      { label: '蓝色', description: '沉稳' },
      { label: '红色', description: '醒目' },
    ],
  },
  {
    surface: 'terminal' as const,
    answer: 'Blue, 绿的也行',
    options: [
      { label: 'Blue', description: '蓝色: 沉稳' },
      { label: 'Red', description: '红色: 醒目' },
    ],
  },
]

for (const { surface, answer, options } of popups) test(`a question popup on the ${surface} is shown translated, and Claude gets English, also for what the person typed`, async ($, on) => {
  // 排在 engine 前面，只看一眼传给引擎的内容
  const drawn: unknown[] = []
  on('ui.render', { component: 'AskUserQuestion' }, ($, e, next) => {
    drawn.push(e.props.questions[0])

    return next(e)
  })
  engine(on)
  const question = {
    question: 'Which color?',
    header: 'Color',
    multiSelect: true,
    options: [
      { label: 'Blue', description: 'Calm' },
      { label: 'Red', description: 'Loud' },
    ],
  }
  haiku(on, {
    改一下: { ...chinese, english: 'Change it' },
    '["Which color?","Color","Blue","Calm","Red","Loud"]': { texts: ['哪种颜色？', '颜色', '蓝色', '沉稳', '红色', '醒目'] },
    绿的也行: { ...chinese, english: 'Green is fine too' },
  })
  const asked: unknown[] = []
  on('tool.call', { tool: 'AskUserQuestion' }, (_, e) => {
    asked.push(e.questions[0]!.question)

    return { result: { questions: e.questions, answers: { 'Which color?': answer } } }
  })

  await $.prompt.submit({ ...typed, text: '改一下' })
  const ran = await $.tool.call({ tool: 'AskUserQuestion', questions: [question] })
  expect(asked).toEqual(['Which color?'])
  expect((ran.result as { answers: object }).answers).toEqual({ 'Which color?': 'Blue, Green is fine too' })

  const ui = await $.ui.mount({
    plugin: 'en-route',
    component: 'AskUserQuestion',
    requestId: 'ask',
    surface,
    props: { tool: 'AskUserQuestion', questions: [question] },
  } as never)
  expect(drawn.at(-1)).toEqual({
    question: '哪种颜色？',
    header: '颜色',
    multiSelect: true,
    options,
  })
  await ui.unmount()
})
