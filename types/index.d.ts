// name 给 Haiku 看（"Simplified Chinese"），label 给人看（"中文"）
export type Language = { name: string; label: string }

export type Prompt = { typed: string; english: string; showsEnglish: boolean }

export type Reply = {
  status: 'running' | 'done' | 'failed'
  translated: string
  showsEnglish: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'en-route': {
      // 用 /en 开关，只管当前对话
      isOn: boolean
      // 用 /en cn 这样选过语言，就不再跟着输入变
      isFixed: boolean
      language: Language | null
      // 还没译完的英文回复
      pending: string[]
      // 都按文本的哈希存：prompts 按原文和英文各存一份，replies 只按英文
      prompts: StateFamily<Prompt>
      replies: StateFamily<Reply>
    }
  }
}
