import Head from "expo-router/head";
import { useEffect, useState } from "react";
import "@/global.css";
import { Desk } from "@/web/desk";
import css from "@/web/desk-page.module.css";
import { farSource, type Source } from "@/web/source";

/** The page that server/main.ts opens with. It shows the jobs in that server's database. */
export default function DeskPage() {
  const [source, setSource] = useState<Source>(), [missing, setMissing] = useState(false);
  useEffect(() => { farSource(new URLSearchParams(location.search).get("key") ?? "").then(setSource, () => setMissing(true)); }, []);
  return (
    <main className={css.page}>
      <Head><title>Tearoff, the office</title><meta name="robots" content="noindex" /></Head>
      {missing ? <div className={css.none}><h1>There is no office at this address</h1><p>This page needs the server from the project folder. <a href="/">The demo on the first page</a> has an office of its own.</p></div>
        : <><Desk source={source} news="New copies appear here by themselves" level={1} /><p className={css.reset}><button type="button" onClick={() => { if (confirm("Delete everything the phone sent today, and start the day again?")) void source?.reset(); }}>Start the day over</button></p></>}
    </main>
  );
}
