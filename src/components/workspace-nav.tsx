"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/format";

const links = [
  { href: "/home", label: "Overview" },
  { href: "/candidates", label: "Candidates" },
  { href: "/pools", label: "Pools" },
  { href: "/sources", label: "Sources" },
];

export function WorkspaceNav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto lg:flex-col">
      {links.map((link) => {
        const active = pathname === link.href || (link.href !== "/home" && pathname.startsWith(`${link.href}/`));
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cx(
              "rounded-md px-3 py-2 text-sm whitespace-nowrap",
              active ? "bg-ink text-paper" : "text-ink hover:bg-paper-2",
            )}
            aria-current={active ? "page" : undefined}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
