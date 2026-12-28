// name 给 Haiku 看（"Simplified Chinese"），label 给人看（"中文"）
export type Language = { name: string; label: string }

// 一个目录的设置。language 是 null 表示跟着输入走
export type Folder = { isOn: boolean; language: Language | null }

export type Prompt = { typed: string; english: string; showsEnglish: boolean }

// 回复里的一段。没译好时 translated 是空的
export type Piece = { status: 'running' | 'done' | 'failed'; translated: string }

declare module 'claude-code' {
  interface PluginState {
    'en-route': {
      // 这个对话正在译成的语言
      language: Language | null
      // 还没译完的段
      pending: string[]
      // 都按文本的哈希存：prompts 按原文和英文各存一份，pieces 按每段英文，showsEnglish 按整条回复
      prompts: StateFamily<Prompt>
      pieces: StateFamily<Piece>
      showsEnglish: StateFamily<boolean>
      // 选择框里每段英文的译文
      labels: StateFamily<string>
    }
  }
}
