<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="2.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:sitemap="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:xhtml="http://www.w3.org/1999/xhtml"
  xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes" />
  <xsl:template match="/">
    <html lang="en">
      <head>
        <title>ResumeSpec — XML Sitemap</title>
        <meta name="robots" content="noindex, follow" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            background: #f8fafc;
            color: #0f172a;
            margin: 0;
            padding: 32px 20px;
          }
          .wrap {
            max-width: 1040px;
            margin: 0 auto;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 16px;
            overflow: hidden;
            box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06);
          }
          .header {
            background: linear-gradient(135deg, #0f172a, #1e293b);
            color: #f8fafc;
            padding: 24px 28px;
            border-bottom: 3px solid #b8862d;
          }
          .header h1 {
            margin: 0 0 6px;
            font-size: 20px;
            font-weight: 700;
            letter-spacing: -0.02em;
          }
          .header p {
            margin: 0;
            font-size: 13px;
            color: #cbd5e1;
          }
          .meta-bar {
            display: flex;
            flex-wrap: wrap;
            gap: 16px;
            padding: 14px 28px;
            background: #f1f5f9;
            border-bottom: 1px solid #e2e8f0;
            font-size: 13px;
            color: #334155;
          }
          .meta-bar strong { color: #0f172a; }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 13px;
          }
          th {
            text-align: left;
            padding: 12px 16px;
            background: #f8fafc;
            color: #475569;
            font-weight: 600;
            border-bottom: 1px solid #e2e8f0;
          }
          td {
            padding: 12px 16px;
            border-bottom: 1px solid #f1f5f9;
            vertical-align: middle;
          }
          tr:hover td { background: #f8fafc; }
          a {
            color: #0f172a;
            font-weight: 600;
            text-decoration: none;
          }
          a:hover {
            color: #b8862d;
            text-decoration: underline;
          }
          .badge {
            display: inline-block;
            padding: 2px 8px;
            border-radius: 6px;
            background: #fef3c7;
            color: #92400e;
            font-weight: 600;
            font-size: 12px;
          }
          .langs {
            color: #64748b;
            font-size: 12px;
          }
        </style>
      </head>
      <body>
        <div class="wrap">
          <div class="header">
            <h1>ResumeSpec — Multilingual XML Sitemap</h1>
            <p>Canonical URLs, hreflang alternates (EN, PT, ES, FR, DE, IT), and crawl priorities for www.resumespec.com.</p>
          </div>
          <div class="meta-bar">
            <span><strong>Indexed URLs:</strong> <xsl:value-of select="count(sitemap:urlset/sitemap:url)" /></span>
            <span><strong>Languages:</strong> en, pt, es, fr, de, it, x-default</span>
            <span><strong>Robots:</strong> <a href="/robots.txt">/robots.txt</a></span>
          </div>
          <table>
            <thead>
              <tr>
                <th>URL</th>
                <th>Alternates</th>
                <th>Priority</th>
                <th>Change Freq</th>
                <th>Last Modified</th>
              </tr>
            </thead>
            <tbody>
              <xsl:for-each select="sitemap:urlset/sitemap:url">
                <tr>
                  <td>
                    <a href="{sitemap:loc}"><xsl:value-of select="sitemap:loc" /></a>
                  </td>
                  <td class="langs">
                    <xsl:value-of select="count(xhtml:link)" /> hreflang
                  </td>
                  <td>
                    <span class="badge"><xsl:value-of select="sitemap:priority" /></span>
                  </td>
                  <td><xsl:value-of select="sitemap:changefreq" /></td>
                  <td><xsl:value-of select="sitemap:lastmod" /></td>
                </tr>
              </xsl:for-each>
            </tbody>
          </table>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
