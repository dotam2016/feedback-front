import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeSanitize from 'rehype-sanitize'

interface HastNode {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: HastNode[]
}

const MENTION = /(^|[^A-Za-z0-9._@-])@([A-Za-z0-9._-]*[A-Za-z0-9_])/g
const SKIP_TAGS = new Set(['code', 'pre', 'a'])

/**
 * Wraps @username in <span class="mention">. Runs AFTER rehype-sanitize (which would strip the class),
 * only splits plain text nodes — never code/links — so it cannot introduce markup from user input.
 */
function rehypeMentions() {
  const walk = (node: HastNode) => {
    if (!node.children || (node.tagName && SKIP_TAGS.has(node.tagName))) return
    node.children = node.children.flatMap((child): HastNode[] => {
      if (child.type !== 'text' || !child.value) {
        walk(child)
        return [child]
      }
      const parts: HastNode[] = []
      let last = 0
      for (const match of child.value.matchAll(MENTION)) {
        const start = (match.index ?? 0) + match[1].length
        if (start > last) parts.push({ type: 'text', value: child.value.slice(last, start) })
        parts.push({
          type: 'element',
          tagName: 'span',
          properties: { className: ['mention'] },
          children: [{ type: 'text', value: `@${match[2]}` }],
        })
        last = start + match[2].length + 1
      }
      if (last === 0) return [child]
      if (last < child.value.length) parts.push({ type: 'text', value: child.value.slice(last) })
      return parts
    })
  }
  return (tree: HastNode) => walk(tree)
}

/** Renders user Markdown. rehype-sanitize strips raw HTML/scripts; links open in a new tab. */
export function MarkdownBody({ children }: { children: string }) {
  return (
    <div className="text-sm [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_.mention]:rounded [&_.mention]:bg-primary/10 [&_.mention]:px-1 [&_.mention]:font-medium [&_.mention]:text-primary [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-primary [&_img]:max-h-96 [&_li]:ml-5 [&_ol]:list-decimal [&_p]:my-1 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-muted [&_pre]:p-2 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_ul]:list-disc">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize, rehypeMentions]}
        components={{
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-primary underline"
            >
              {children}
            </a>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}
