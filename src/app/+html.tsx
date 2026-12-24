import { useServerDocumentContext } from "expo-router/html";
import type { ReactNode } from "react";

/** The page around the app in the browser. The router hands over its styles and scripts, and they have to be placed here. */
export default function Html({ children }: { children: ReactNode }) {
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();
  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#c7ced3" />
        <link rel="preload" href="/fonts/sofia-sans-extra-condensed.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/sofia-sans.woff2" as="font" type="font/woff2" crossOrigin="" />
        {headNodes}
      </head>
      <body {...bodyAttributes}>{children}{bodyNodes}</body>
    </html>
  );
}
