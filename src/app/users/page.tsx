import { notFound } from "next/navigation";
import { auth } from "../../server/auth";
import { hosted } from "../../server/beta";
import { listAccounts } from "../../server/accounts";
import { usingDatabase } from "../../server/db/client";
import { PageContainer, PageHeader } from "../../components/layout/page-container";

export const metadata = { title: "Users · Sprechklar" };

const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin",
});

export default async function Users() {
  if (!hosted() || !(await auth())?.owner) notFound();
  const users = await usingDatabase(listAccounts).catch(() => null);
  return (
    <PageContainer className="users-users">
      <PageHeader title="Users" />
      {!users ? <p role="alert">Couldn’t load the user list. Reload to try again.</p> : <>
        <p>{users.length} {users.length === 1 ? "account" : "accounts"} · Most recently active first · Berlin time</p>
        <table className="overflow-hidden rounded-card border border-solid border-line bg-surface text-left text-sm">
          <thead><tr><th>Google account</th><th>First sign-in</th><th>Last active</th></tr></thead>
          <tbody>{users.map(({email, joined, active}) =>
            <tr key={email + joined}>
              <th scope="row">{email}</th>
              <td><time dateTime={new Date(joined).toISOString()}>{date.format(new Date(joined))}</time></td>
              <td><time dateTime={new Date(active).toISOString()}>{date.format(new Date(active))}</time></td>
            </tr>)}</tbody>
        </table>
        <small>Last active includes sign-ins, clicks, typing and scrolling. Times can lag by a minute. Refresh to update.</small>
      </>}
    </PageContainer>
  );
}
