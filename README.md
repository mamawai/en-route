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

Choose your language first:

| Type | What it does |
|---|---|
| **`/en cn`**, **`/en jp`**, `/en français`, … | Recommended. Turns translation on, with replies always in that language |
| `/en auto` | Replies follow the language you write in (the default) |
| `/en` | Turns translation off, or on again |

These apply to the current conversation.

The **EN** button under a message or a reply switches between your language and the English. Use it on your own messages to check what Claude was told.

## What is translated

| Text | How it reaches you |
|---|---|
| Your messages, Claude's replies | Translated by Claude Haiku, with the **EN** button |
| Notes while it works, command descriptions, the task list, the summary box | Written by Claude directly in your language |
| Question popups | In English, because your choice goes straight back to Claude |
| Code, links, file paths, pasted text, words in quotation marks | Never changed |

If a message cannot be translated, it is sent as you typed it. If a reply cannot be translated, it stays in English and its button tries again.

## Good to know

- **Cost.** Every message and reply is one or more calls to Claude Haiku through your own Claude Code session. They count toward your plan, or are billed to your API key.
- **Privacy.** The text goes to Claude and nowhere else. There is no other service and no key to set up.
- **Mistakes.** Haiku can mistranslate. Check important instructions with the **EN** button.
- **English now and then.** Some short notes come from Claude's thinking. The app draws those itself, so a plugin cannot translate them.
- **Versions.** Tested with Claude Code 2.1.358 on Windows, in the desktop app's Code tab and in the terminal. It is a Claude Code mod, and the interface for mods is still new, so an update may break it.

## Develop

```
claude --plugin-dir .
claude plugin test .
claude plugin validate .
```

## 中文说明

用你自己的语言写，Claude 用英文工作，回复再译回你的语言。

安装（在终端的 Claude Code 里）：

```
/plugin install en-route --marketplace mamawai/en-route
```

桌面端：点输入框旁的 **+** → **Plugins** → **Add marketplace**，填 `mamawai/en-route`，再添加 **en-route**。

用法：

- **`/en cn`（推荐）**：打开翻译，回复固定译成中文。`/en jp`、`/en 한국어` 等也可以。
- `/en auto`：跟着你打的语言走（默认）。
- `/en`：关闭或重新打开翻译。
- 点消息下面的 **EN** 按钮，可以看英文原文，也能核对 Claude 实际收到的内容。

翻译用的是 Claude Haiku，走你自己的 Claude Code，用量算在你的套餐或 API 账单里，不会发给别的服务。代码、链接、路径、粘贴的内容和引号里的字保持原样。

## License

[MIT](LICENSE)
