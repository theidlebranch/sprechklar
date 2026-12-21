"use client";

import { captureException } from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => { captureException(error); }, [error]);
  return (
    <html lang="en">
      <body>
        <main>
          <h1>Sprechklar couldn’t load this page</h1>
          <button onClick={retry}>Try again</button>
        </main>
      </body>
    </html>
  );
}
