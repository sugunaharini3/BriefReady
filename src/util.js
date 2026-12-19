export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      return ok
    } catch {
      return false
    }
  }
}

export function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const SAMPLES = [
  {
    name: 'Chat thread',
    text: "Ravi: Hi, we need a modern website for our bakery. Budget around ₹20,000. Need it by Friday.\nMe: Sure. How many pages do you need?\nRavi: Actually the budget is ₹35,000 and I need it by 30 December. Maybe 5 pages, with online payments.",
  },
  {
    name: 'Bakery website',
    text: "Hi, we need a modern shopping website for our bakery. Should be clean and easy to use, with online payments. We'd like it quickly, ASAP if possible. Budget is flexible. Something like Zomato but for cakes.",
  },
  {
    name: 'Gym app',
    text: "Hello, I run a small gym in Pune. Need a mobile app for members to book classes and get reminders. Android first. Launch by 15 March. Budget around ₹80,000. We'll send the logo and brand colours (black and orange). Looks professional, nothing too fancy.",
  },
  {
    name: 'Café posts',
    text: "Can you make a logo and a few social media posts for my cafe? Something creative and eye-catching. I'll send photos. Need it in 3 days, as discussed on the call.",
  },
]
