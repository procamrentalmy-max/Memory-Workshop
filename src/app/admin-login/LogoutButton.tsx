import { adminLogout } from "./actions";

export function LogoutButton() {
  return (
    <form action={adminLogout}>
      <button type="submit" className="btn btn-ghost !px-4 !py-2 text-sm">Log out</button>
    </form>
  );
}
