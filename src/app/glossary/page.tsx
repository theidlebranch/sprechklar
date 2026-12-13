import { readFile } from "node:fs/promises";
import { join } from "node:path";
import Link from "next/link";
import { PageContainer } from "../../components/layout/page-container";
import styles from "./glossary.module.css";

export const metadata = { title: "Practice glossary · Sprechklar" };

export default async function Glossary() {
  // The glossary uses only a title, section headings and plain paragraphs.
  const source = await readFile(join(process.cwd(), "docs/glossary.md"), "utf8");
  const [title, ...sections] = source.trim().split(/^## /m);
  return (
    <PageContainer className={styles.page}>
      <Link href="/progress">← Progress</Link>
      <h1>{title?.replace(/^# /, "").trim()}</h1>
      {sections.map(section => {
        const [name = "", ...paragraphs] = section.trim().split(/\n\s*\n/);
        const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        return (
          <section id={id} key={id}>
            <h2>{name}</h2>
            {paragraphs.map(text => <p key={text}>{text}</p>)}
            {id === "essentials" && <Link href="/vocabulary">Explore Essentials →</Link>}
            {id === "word-forms" && <Link href="/vocabulary?deck=My%20words">See my words →</Link>}
          </section>
        );
      })}
    </PageContainer>
  );
}
