// name 给 Haiku 看（"Simplified Chinese"），label 给人看（"中文"）
export type Language = { name: string; label: string }

// 一个目录的设置。language 是 null 表示跟着输入走
export type Folder = { isOn: boolean; language: Language | null }

export type Prompt = { typed: string; english: string; showsEnglish: boolean }

// 回复里的一段。没译好时 translated 是空的
export type Piece = { status: 'running' | 'done' | 'failed'; translated: string }

// 按文本的哈希记住的四种东西：prompts 按原文和英文各记一份，pieces 按每段英文，
// showsEnglish 按整条回复，labels 按选择框里每段英文
export type Kept = { prompts: Prompt; pieces: Piece; showsEnglish: boolean; labels: string }

// 一个桶，装很多条，早的在前
export type Bucket<K extends keyof Kept> = [id: string, value: Kept[K]][]

declare module 'claude-code' {
  interface PluginState {
    'en-route': {
      // 这个对话正在译成的语言
      language: Language | null
      // 还没译完的段
      pending: string[]
      // 屏幕上用的，只在内存里，一条一个值，名字是“哪种:哈希”
      live: StateFamily<Kept[keyof Kept]>
      // 随对话保存的那一份，分桶装。0.3.1 和更早的版本不分桶，一条一个值
      prompts: StateFamily<Bucket<'prompts'> | Prompt>
      pieces: StateFamily<Bucket<'pieces'> | Piece>
      showsEnglish: StateFamily<Bucket<'showsEnglish'> | boolean>
      labels: StateFamily<Bucket<'labels'> | string>
    }
  }
}
