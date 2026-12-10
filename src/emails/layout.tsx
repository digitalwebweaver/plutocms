import type { ReactNode } from 'react';

/**
 * Shared email layout (FR-NOTIF-011). Emails can't use CSS variables or classes, so the brand
 * colours from design.md §1 are repeated here as inline styles; this file is the only place for them.
 */
export const email = {
  brand: '#0B4A6B',
  brandDeep: '#062A3F',
  accent: '#E3A33B',
  ink: '#0E2433',
  muted: '#4A5B67',
  line: '#E1E9EF',
  tint: '#F3F8FB',
  font: "'Plus Jakarta Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
};

export function EmailLayout({ preview, children }: { preview: string; children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light" />
      </head>
      <body
        style={{ margin: 0, padding: 0, background: email.tint, fontFamily: email.font, color: email.ink }}
      >
        {/* Inbox preview line */}
        <div style={{ display: 'none', maxHeight: 0, overflow: 'hidden' }}>{preview}</div>
        <table
          role="presentation"
          width="100%"
          cellPadding={0}
          cellSpacing={0}
          style={{ background: email.tint }}
        >
          <tbody>
            <tr>
              <td align="center" style={{ padding: '32px 16px' }}>
                <table
                  role="presentation"
                  width="100%"
                  cellPadding={0}
                  cellSpacing={0}
                  style={{ maxWidth: 520, background: '#FFFFFF', borderRadius: 16, overflow: 'hidden' }}
                >
                  <tbody>
                    <tr>
                      <td style={{ background: email.brandDeep, padding: '20px 28px' }}>
                        <span
                          style={{
                            color: '#FFFFFF',
                            fontSize: 18,
                            fontWeight: 800,
                            letterSpacing: '-0.01em',
                          }}
                        >
                          LVB <span style={{ color: email.accent }}>Pluto</span>
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: '28px 28px 8px', fontSize: 16, lineHeight: 1.6 }}>{children}</td>
                    </tr>
                    <tr>
                      <td
                        style={{
                          padding: '8px 28px 28px',
                          fontSize: 12,
                          lineHeight: 1.5,
                          color: email.muted,
                        }}
                      >
                        <hr style={{ border: 0, borderTop: `1px solid ${email.line}`, margin: '0 0 16px' }} />
                        LVB Pluto · Business networking chapter, Vadodara. You’re receiving this because of
                        activity on your account.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  );
}

export function EmailButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <table role="presentation" cellPadding={0} cellSpacing={0} style={{ margin: '24px 0' }}>
      <tbody>
        <tr>
          <td style={{ background: email.brand, borderRadius: 999 }}>
            <a
              href={href}
              style={{
                display: 'inline-block',
                padding: '14px 28px',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: 15,
                textDecoration: 'none',
              }}
            >
              {children}
            </a>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

export const p = { margin: '0 0 14px' } as const;
export const small = { margin: '0 0 14px', fontSize: 13, color: email.muted } as const;
export const h1 = { margin: '0 0 12px', fontSize: 22, lineHeight: 1.25, fontWeight: 800 } as const;
