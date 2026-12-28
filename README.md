<h1 align="center">en-route</h1>

<p align="center">
  <b>Write to Claude Code in your own language. Claude works in English.<br>
  You read the replies in your own language.</b>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#use">Use</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#is-it-safe">Is it safe?</a> ·
  <a href="#中文说明">中文说明</a>
</p>

| | You see | Claude sees |
|---|---|---|
| **You write** | 把登录按钮改成蓝色，别动其他地方 | Change the login button to blue, and don't touch anything else. |
| **Claude replies** | 已完成，登录按钮现在是蓝色。 | Done. The login button is now blue. |

Your words go *en route* through English (EN), hence the name. English usually takes fewer tokens than the same text in other languages, and Claude's context stays in one language.

## Install

In the terminal, inside Claude Code:

```
/plugin install en-route --marketplace mamawai/en-route
```

In the desktop app: **+** next to the prompt box → **Plugins** → **Add marketplace** → `mamawai/en-route`, then add **en-route**.

## Use

en-route is off until you turn it on in a folder. Every conversation in that folder then uses it, new ones too. Other folders are not affected.

| Type | What it does |
|---|---|
| **`/en cn`**, `/en jp`, `/en français`, … | **Recommended.** Turns it on, with replies always in that language |
| `/en auto` | Turns it on, with replies in the language you write in |
| `/en` | Turns it off, or on again |

Each translated message has a button under it (**中文** stands for your language):

| Button | Meaning |
|---|---|
| **EN** / **中文** | Switches between the two. Use it on your own messages to check what Claude was told |
| **中文 …** | Still translating |
| **中文 ↻** | Part of the reply could not be translated and stays in English. Press to try again |

If your own message cannot be translated, it is sent as you typed it.

## How it works

```mermaid
flowchart LR
    You(["You"])

    subgraph PC["Your computer"]
        ER["en-route"]
        CC["Claude Code<br>conversation"]
    end

    subgraph AI["Your Claude account"]
        Haiku["Claude Haiku<br>translates"]
        Claude["Claude<br>does the work"]
    end

    OFF["Your files<br>Your login<br>Shell commands<br>Other servers"]

    You <-->|"your language"| ER
    ER <-->|"text to translate"| Haiku
    ER <-->|"in English"| CC
    CC <-->|"in English"| Claude
    ER -.-x|"never touches"| OFF

    classDef yours fill:#00694e,stroke:#00694e,color:#fff
    classDef claudes fill:#0a4a94,stroke:#0a4a94,color:#fff
    classDef frame fill:none,stroke:#8b989e
    classDef off fill:none,stroke:#8b989e,stroke-dasharray:4
    class You,ER yours
    class CC,Haiku,Claude claudes
    class PC,AI frame
    class OFF off
```

Claude does not know the plugin is there. It gets your message in English and nothing else: no instructions, no hint about your language, not even the `/en` command.

Each time Claude finishes a paragraph, Claude Haiku translates it, and the translation takes its place on your screen only.

## Is it safe?

- **Your text goes only to Claude.** Haiku is called through your own Claude Code session. There is no other service, no key to set up, and nothing is collected.
- **It stays out of everything else.** The code reads none of your files, runs no commands, never touches your login and makes no network requests of its own.
- **It leaves your code alone.** Code, links and file paths in messages are swapped for markers before translation and put back unchanged. If a marker is lost, the translation is not used.
- **It saves two things,** both on your computer: your `/en` setting and the messages it translated.
- **You can check.** The whole plugin is two short files: [register.tsx](hooks/register.tsx) and [translate.ts](hooks/translate.ts).

The real risk is a wrong translation. Haiku can make mistakes, so check important instructions with the **EN** button.

## What gets translated

| Text | | |
|---|:---:|---|
| Your messages, Claude's replies, notes while it works | ✅ | |
| Question popups | ✅ | Claude gets your choice, and anything you type there, in English. In the terminal, option names stay in English with the translation beside them |
| Code, links, file paths, pasted text, words you put in quotes | ➖ | On purpose: you usually need these exactly as they are |
| Gray command descriptions, the task list, the summary box at the end of a turn | ➖ | The desktop app draws these itself, so a plugin cannot translate them on your screen alone |
| Short notes from Claude's thinking | ➖ | On purpose: en-route leaves Claude's thinking alone |

> [!NOTE]
> So you will see some English while Claude works. Telling Claude to write those parts in your language would put your language in its context, and keeping it out is the point of this plugin.

## Good to know

- **Cost.** Translations are calls to Claude Haiku through your own Claude Code session. They count toward your plan or API bill.
- **Versions.** We recommend the latest version of Claude Code. The minimum is 2.1.287 in the terminal and 2.1.286 in the desktop app. Tested with 2.1.358 on Windows, in both. The plugin interface it uses is still new, so a future update may break it.

## Anthropic's terms

We believe en-route follows them. This is our reading, not legal advice.

It uses the [plugin interface Anthropic documents](https://code.claude.com/docs/en/plugins/mods/overview), and calls Haiku through [the function Claude Code gives to plugins](https://code.claude.com/docs/en/plugins/mods/api). It does not modify Claude Code or the desktop app, touch Claude's thinking, or use conversations to train anything.

The terms neither name nor approve plugins like this one, and they can change. If it matters for your work, read the [Consumer Terms](https://www.anthropic.com/legal/consumer-terms), the [Usage Policy](https://www.anthropic.com/legal/aup) and Claude Code's [legal page](https://code.claude.com/docs/en/legal-and-compliance). If you use Claude through your company, its agreement applies.

en-route is an independent project, not made, reviewed or endorsed by Anthropic.

## Develop

```
claude --plugin-dir .
claude plugin test .
claude plugin validate .
```

## Thanks

Thanks to [LinuxDo](https://linux.do/). The idea for this project came from the community there.

Sincere, friendly, united and professional: together we build a community we are proud of.

[MIT license](LICENSE)

---

## 中文说明

**用你自己的语言写，Claude 用英文工作，回复再译回你的语言。**

### 安装

终端里，在 Claude Code 中输入：

```
/plugin install en-route --marketplace mamawai/en-route
```

桌面端：输入框旁的 **+** → **Plugins** → **Add marketplace** → 填 `mamawai/en-route`，再添加 **en-route**。

### 用法

默认是关的，在需要的项目目录里打开一次就行。这个目录里的对话都会生效，包括以后新开的，其他目录不受影响。

| 输入 | 作用 |
|---|---|
| **`/en cn`**、`/en jp`、`/en 한국어` 等 | **推荐。** 打开翻译，回复固定用这种语言 |
| `/en auto` | 打开翻译，你用什么语言写，就用什么语言回复 |
| `/en` | 关闭，或重新打开 |

译过的消息下面有个按钮：

| 按钮 | 含义 |
|---|---|
| **EN** / **中文** | 切换原文和译文。在自己的消息上点一下，可以核对 Claude 实际收到的内容 |
| **中文 …** | 还在译 |
| **中文 ↻** | 有几段没译成，先显示英文，点一下重译 |

你自己的消息如果没译成，会按原样发出去。

### 工作原理

```mermaid
flowchart LR
    You(["你"])

    subgraph PC["你的电脑"]
        ER["en-route"]
        CC["Claude Code<br>里的对话"]
    end

    subgraph AI["你的 Claude 账号"]
        Haiku["Claude Haiku<br>负责翻译"]
        Claude["Claude<br>负责干活"]
    end

    OFF["你的文件<br>你的登录信息<br>终端命令<br>其他服务器"]

    You <-->|"你的语言"| ER
    ER <-->|"要译的文字"| Haiku
    ER <-->|"英文"| CC
    CC <-->|"英文"| Claude
    ER -.-x|"从不接触"| OFF

    classDef yours fill:#00694e,stroke:#00694e,color:#fff
    classDef claudes fill:#0a4a94,stroke:#0a4a94,color:#fff
    classDef frame fill:none,stroke:#8b989e
    classDef off fill:none,stroke:#8b989e,stroke-dasharray:4
    class You,ER yours
    class CC,Haiku,Claude claudes
    class PC,AI frame
    class OFF off
```

Claude 不知道有翻译：它只收到你那句话的英文，没有任何附加提示，连 `/en` 命令也看不到。它每写完一段，Claude Haiku 就译一段，译文只显示在你的屏幕上。

### 安全吗

- **内容只发给 Claude。** 翻译通过你自己的 Claude Code 调用 Haiku，不经过别的服务，不用另外配置密钥，也不收集任何内容。
- **别的一概不碰。** 代码里没有读你的文件、运行命令、接触登录信息的地方，自己也不联网。
- **代码原样保留。** 消息里的代码、链接和路径会先换成记号，译完再原样放回。记号丢了，这份译文就不用。
- **只存两样东西**，都在你自己的电脑上：`/en` 的设置和译过的消息。
- **可以自己查。** 整个插件只有两个不长的文件：[register.tsx](hooks/register.tsx) 和 [translate.ts](hooks/translate.ts)。

真正的风险是译错。Haiku 可能出错，重要的指令请点 **EN** 核对。

### 哪些会译

| 内容 | | |
|---|:---:|---|
| 你的消息、Claude 的回复、工作中的说明 | ✅ | |
| 选择框 | ✅ | 你选的和自己打的字，Claude 收到的都是英文。终端里选项的名字保留英文，译文写在旁边 |
| 代码、链接、路径、粘贴的内容、你写在引号里的字 | ➖ | 有意保留，这些通常要一字不差 |
| 灰色的命令描述、任务清单、每轮结束时的摘要框 | ➖ | 桌面端自己画的，插件没法只在屏幕上把它们译过来 |
| 来自 Claude 思考的简短说明 | ➖ | 有意保留，en-route 不碰 Claude 的思考 |

> [!NOTE]
> 所以 Claude 工作时你会看到一些英文。让 Claude 直接用你的语言写这些，你的语言就会进入它的上下文，而这个插件就是为了避免这一点。

### 须知

- **费用**：翻译通过你自己的 Claude Code 调用 Claude Haiku，用量算在你的套餐或 API 账单里。
- **版本**：推荐使用最新版的 Claude Code。最低要求：终端 2.1.287，桌面端 2.1.286。在 Windows 上用 2.1.358 测过，两边都正常。插件用的接口还很新，以后 Claude Code 更新也可能让它失效。

### Anthropic 的条款

我们认为 en-route 符合条款。这是我们自己的理解，不是法律意见。

它用的是 [Anthropic 公开的插件接口](https://code.claude.com/docs/en/plugins/mods/overview)，通过 [Claude Code 提供给插件的功能](https://code.claude.com/docs/en/plugins/mods/api)调用 Haiku。它不修改 Claude Code 或桌面端，不碰 Claude 的思考，也不用对话来训练任何东西。

条款里没有提到这类插件，也没有说认可，而且可能会变。如果这对你很重要，请看一下[消费者条款](https://www.anthropic.com/legal/consumer-terms)、[使用政策](https://www.anthropic.com/legal/aup)和 Claude Code 的[法律说明](https://code.claude.com/docs/en/legal-and-compliance)。通过公司使用 Claude 的，以公司的协议为准。

en-route 是独立项目，不是 Anthropic 制作的，也没有经过它的审核或认可。

### 致谢

感谢 [LinuxDo](https://linux.do/)，项目的灵感来自佬友们。

真诚、友善、团结、专业，共建你我引以为荣之社区。
