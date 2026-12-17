import DOMPurify from 'dompurify'
import { Marked } from 'marked'
import markedKatex from 'marked-katex-extension'
import 'katex/dist/katex.min.css'

const parser = new Marked({ breaks: true })
parser.use(markedKatex({ throwOnError: false, trust: false }))

export function chatMarkdown(value) {
  return DOMPurify.sanitize(parser.parse(value || ''))
}
