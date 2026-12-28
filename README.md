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

## What is translated

| Text | How it reaches you |
|---|---|
| Your messages, Claude's replies, notes while it works | Translated by Claude Haiku, with the **EN** button |
| Question popups | Translated on your screen. Claude gets your choice, and anything you type there, in English |
| Command descriptions, the task list, the summary box, and some short notes | In English. The app draws these itself, out of a plugin's reach |
| Code, links, file paths, pasted text, words in quotation marks | Never changed |

While a reply is being translated, its button ends in **…**. If a paragraph could not be translated, it stays in English and the button ends in **↻**: press it to try again. If your own message cannot be translated, it is sent as you typed it.

## Good to know

- **Cost.** Every message is a call to Claude Haiku, and so is every paragraph or two of a reply, through your own Claude Code session. They count toward your plan, or are billed to your API key.
- **Privacy.** The text goes to Claude and nowhere else. There is no other service and no key to set up.
- **Mistakes.** Haiku can mistranslate. Check important instructions with the **EN** button.
- **Versions.** Tested with Claude Code 2.1.358 on Windows, in the desktop app's Code tab and in the terminal. It is a Claude Code mod, and the interface for mods is still new, so an update may break it.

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

翻译用的是 Claude Haiku，走你自己的 Claude Code，用量算在你的套餐或 API 账单里，不会发给别的服务。代码、链接、路径、粘贴的内容和引号里的字保持原样。

## License

[MIT](LICENSE)
