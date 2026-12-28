# en-route

Write to Claude Code in your own language. Claude works in English. You read the replies in your own language.

```
You type        把登录按钮改成蓝色，别动其他地方
Claude gets     Change the login button to blue, and don't touch anything else.
Claude writes   Done. The login button is now blue.
You read        已完成，登录按钮现在是蓝色。   [ EN ]
```

The name: your words go *en route* through English (EN), on the way in and on the way out. English usually takes fewer tokens than the same text in other languages, and it keeps Claude's context in one language.

[中文说明](#中文说明)

## Install

In a terminal session of Claude Code:

```
/plugin install en-route --marketplace mamawai/en-route
```

Or from a shell:

```
claude plugin install en-route --marketplace mamawai/en-route
```

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `mamawai/en-route`, then add **en-route**.

## Use

en-route does nothing until you turn it on, folder by folder. In the project where you want it, type:

| Type | What it does |
|---|---|
| **`/en cn`**, **`/en jp`**, `/en français`, … | Recommended. Turns translation on in this folder, with replies always in that language |
| `/en auto` | Turns it on, with replies in the language you write in |
| `/en` | Turns it off in this folder, or on again |

The choice is remembered: every conversation in that folder uses it, new ones too. Other folders are not affected.

The **EN** button under a message or a reply switches between your language and the English. Use it on your own messages to check what Claude was told.

## Nothing added to Claude's context

Claude does not know the plugin is there. It gets your message in English and nothing else: no instructions, no hint about your language, not even the `/en` command. It answers naturally, in English, and the translation happens outside its conversation.

As Claude writes, each finished paragraph goes to Claude Haiku and its translation takes the paragraph's place on your screen. Claude's own copy stays in English.

## What is translated, and what is not

Translated:

| Text | How it reaches you |
|---|---|
| Your messages, Claude's replies, notes while it works | Translated by Claude Haiku, with the **EN** button |
| Question popups | Translated on your screen. Claude gets your choice, and anything you type there, in English |

Left as it is:

| Text | Why |
|---|---|
| Code, links, file paths, pasted text, words in quotation marks | On purpose. You usually need these exactly as they are: an error message, or the wording for a button |
| The gray lines that describe a command | The desktop app draws them itself. A plugin can ask to change them, but the change does not show |
| The task list | The desktop app does not hand it to plugins |
| The summary box at the end of a turn | The desktop app draws it from Claude's own text. Changing it would mean changing what Claude wrote, and so its context |
| Short notes that come from Claude's thinking | On purpose. en-route does not read, translate or change Claude's thinking |

Claude could write some of these in your language if the plugin told it to. It does not, because then your language would be in Claude's context, and keeping it out is the point of this plugin. So you will see some English while Claude works. That is the limit, not a fault.

While a reply is being translated, its button ends in **…**. If a paragraph could not be translated, it stays in English and the button ends in **↻**: press it to try again. If your own message cannot be translated, it is sent as you typed it.

## Good to know

- **Cost.** Every message is a call to Claude Haiku, and so is every paragraph or two of a reply, through your own Claude Code session. They count toward your plan, or are billed to your API key.
- **Privacy.** The text goes to Claude and nowhere else. There is no other service and no key to set up.
- **Mistakes.** Haiku can mistranslate. Check important instructions with the **EN** button.
- **Versions.** Tested with Claude Code 2.1.358 on Windows, in the desktop app's Code tab and in the terminal. It is a Claude Code mod, and the interface for mods is still new, so an update may break it.

## Does it follow Anthropic's terms?

We believe so, and it is built with that in mind. This is our reading, not legal advice.

What it does:

- It uses the [plugin interface that Anthropic documents](https://code.claude.com/docs/en/plugins/mods/overview). It does not modify Claude Code or the desktop app.
- It calls Haiku through [the function Claude Code gives to plugins](https://code.claude.com/docs/en/plugins/mods/api), in your own session and on your own plan or API key.
- It translates what you and Claude write to each other, for you, on your screen.

What it does not do:

- It does not read, store or pass on your login, and it does not let anyone else use your account.
- It makes no network requests of its own, reads none of your files and runs no commands.
- It does not collect conversations or use them to train anything. Translations are kept with the conversation on your computer.
- It does not touch Claude's thinking.

What we cannot promise: Anthropic's terms neither name plugins like this one nor approve them, and they can change. If it matters for your work, read the [Consumer Terms](https://www.anthropic.com/legal/consumer-terms), the [Usage Policy](https://www.anthropic.com/legal/aup) and Claude Code's [legal page](https://code.claude.com/docs/en/legal-and-compliance), or ask Anthropic. If you use Claude through your company, its agreement and rules apply.

en-route is an independent project. It is not made, reviewed or endorsed by Anthropic.

## Develop

```
claude --plugin-dir .
claude plugin test .
claude plugin validate .
```

## 中文说明

用你自己的语言写，Claude 用英文工作，回复再译回你的语言。

插件不往 Claude 的上下文里加任何东西：它只收到你那句话的英文，不知道有翻译，自然地用英文回复。Claude 每写完一段，Haiku 就译一段，译文只显示在你的屏幕上。

安装（在终端的 Claude Code 里）：

```
/plugin install en-route --marketplace mamawai/en-route
```

桌面端：点输入框旁的 **+** → **Plugins** → **Add marketplace**，填 `mamawai/en-route`，再添加 **en-route**。

用法：装好后默认是关的，在需要的项目目录里打开一次就行。这个目录里以后新开的对话都会生效，其他目录不受影响。

- **`/en cn`（推荐）**：在当前目录打开翻译，回复固定译成中文。`/en jp`、`/en 한국어` 等也可以。
- `/en auto`：打开翻译，跟着你打的语言走。
- `/en`：在当前目录关闭或重新打开。
- 点消息下面的 **EN** 按钮，可以看英文原文，也能核对 Claude 实际收到的内容。

翻译用的是 Claude Haiku，走你自己的 Claude Code，用量算在你的套餐或 API 账单里，不会发给别的服务。

### 为什么有的译了，有的没译

会译的：你的消息、Claude 的回复和工作中的说明、选择框。选择框里你选的和自己打的字，Claude 收到的都是英文。

不译的：

| 内容 | 原因 |
|---|---|
| 代码、链接、路径、粘贴的内容、引号里的字 | 有意保留。这些通常要一字不差，比如报错信息，或者按钮上要用的文案 |
| 灰色的命令描述 | 桌面端自己画的。插件可以要求改，但改了不会显示出来 |
| 任务清单 | 桌面端不把它交给插件 |
| 每轮结束时的摘要框 | 桌面端直接照 Claude 的原文画。要改就得改 Claude 写的内容，也就动了它的上下文 |
| 来自 Claude 思考的简短说明 | 有意不碰。en-route 不读取、不翻译、不改动 Claude 的思考 |

其中有几样，只要告诉 Claude 你用什么语言，它就能直接写成你的语言。我们没有这样做，因为那样你的语言就进了 Claude 的上下文，而不干扰上下文正是这个插件的目的。所以 Claude 工作时你会看到一些英文，这是边界，不是故障。

### 会不会违反 Anthropic 的条款

我们认为不会，设计时也一直注意这一点。以下是我们自己的理解，不是法律意见。

- 用的是 [Anthropic 公开的插件接口](https://code.claude.com/docs/en/plugins/mods/overview)，不修改 Claude Code 或桌面端。
- 通过 [Claude Code 提供给插件的功能](https://code.claude.com/docs/en/plugins/mods/api)调用 Haiku，用的是你自己的会话和额度。
- 不读取、不保存、不转发你的登录信息，也不让别人使用你的账号。
- 自己不联网，不读你的文件，不运行命令。
- 不收集对话，不用来训练任何东西。译文和对话一起存在你自己的电脑上。
- 不碰 Claude 的思考内容。

不能保证的：条款里没有提到这类插件，也没有说认可，而且条款可能会变。如果这对你很重要，请自己看一下[消费者条款](https://www.anthropic.com/legal/consumer-terms)、[使用政策](https://www.anthropic.com/legal/aup)和 Claude Code 的[法律说明](https://code.claude.com/docs/en/legal-and-compliance)，或者直接问 Anthropic。通过公司使用 Claude 的，以公司的协议和规定为准。

en-route 是独立项目，不是 Anthropic 制作的，也没有经过 Anthropic 审核或认可。

## License

[MIT](LICENSE)
