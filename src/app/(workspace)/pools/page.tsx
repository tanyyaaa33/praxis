import Link from "next/link";
import { PageIntro } from "@/components/app-shell";
import { ConfirmForm } from "@/components/confirm-form";
import { Button } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { countForPool, listPools, poolQuery } from "@/lib/candidates";
import { describeQuery, serializeQuery } from "@/lib/query";
import { deletePool } from "@/server/pool-actions";

export const instant = false;
export const metadata = { title: "Pools" };

export default async function PoolsPage() {
  const { workspace } = await requireUser();
  const pools = listPools(workspace.id);

  return (
    <div className="mx-auto max-w-4xl">
      <PageIntro
        title="Pools"
        lede="A pool is a saved view: the same filters, ready to open again. It does not rank anyone."
      />
      {pools.length === 0 ? (
        <p className="text-sm text-muted">
          No pools yet. Filter candidates, then save the view.{" "}
          <Link href="/candidates" className="underline-offset-4 hover:underline">
            Go to candidates
          </Link>
        </p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {pools.map((pool) => {
            const query = poolQuery(pool);
            const search = serializeQuery(query, { includePool: true });
            return (
              <li key={pool.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <Link href={search ? `/candidates?${search}` : "/candidates"} className="text-sm font-medium hover:underline">
                    {pool.name}
                  </Link>
                  <p className="mt-1 text-xs text-muted">
                    {countForPool(workspace.id, pool)} applicants · {describeQuery(query)}
                  </p>
                </div>
                <ConfirmForm action={deletePool.bind(null, pool.id)} message={`Delete the pool “${pool.name}”? The applicants stay.`}>
                  <Button type="submit" variant="ghost">
                    Delete
                  </Button>
                </ConfirmForm>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
