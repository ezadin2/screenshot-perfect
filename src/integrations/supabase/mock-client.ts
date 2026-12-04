import type { AuthChangeEvent, Session, SupabaseClient, User } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

type Row = Record<string, unknown>;

const STORAGE_KEY = "faydarent_demo_session";

const DEMO_ACCOUNTS: Record<
  string,
  {
    id: string;
    password: string;
    role: "admin" | "owner" | "renter";
    fullName: string;
    verified: boolean;
    phone: string;
  }
> = {
  "admin@renta.demo": {
    id: "a0000000-0000-4000-8000-000000000001",
    password: "Admin123!",
    role: "admin",
    fullName: "Demo Admin",
    verified: true,
    phone: "0911000001",
  },
  "owner@renta.demo": {
    id: "a0000000-0000-4000-8000-000000000002",
    password: "Owner123!",
    role: "owner",
    fullName: "Demo Owner",
    verified: true,
    phone: "0911000002",
  },
  "renter@renta.demo": {
    id: "a0000000-0000-4000-8000-000000000003",
    password: "Renter123!",
    role: "renter",
    fullName: "Demo Renter",
    verified: true,
    phone: "0911000003",
  },
};

const tables: Record<string, Row[]> = {
  profiles: Object.entries(DEMO_ACCOUNTS).map(([email, acc]) => ({
    id: acc.id,
    email,
    full_name: acc.fullName,
    phone: acc.phone,
    verified: acc.verified,
    verification_status: acc.verified ? "verified" : "not_verified",
    is_business: false,
    business_name: null,
    created_at: "2026-01-01T00:00:00.000Z",
  })),
  user_roles: Object.values(DEMO_ACCOUNTS).map((acc) => ({
    id: `role-${acc.id}`,
    user_id: acc.id,
    role: acc.role,
  })),
  platform_settings: [
    {
      id: 1,
      require_fayda: false,
      featured_price_etb: 500,
      owner_pro_price_etb: 1200,
      owner_business_price_etb: 2500,
      telebirr_number: "0911000000",
      cbe_account: "1000000000000",
    },
  ],
  categories: [],
  listings: [],
  bookings: [],
  payments: [],
  subscriptions: [],
  notifications: [],
  reports: [],
  reviews: [],
  audit_logs: [],
};

function makeUser(id: string, email: string, fullName: string, role: string): User {
  const now = new Date().toISOString();
  return {
    id,
    email,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { full_name: fullName, role },
    aud: "authenticated",
    created_at: now,
    role: "authenticated",
    updated_at: now,
  };
}

function makeSession(user: User): Session {
  return {
    access_token: `demo.${btoa(JSON.stringify({ sub: user.id, email: user.email }))}.sig`,
    refresh_token: "demo-refresh-token",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: "bearer",
    user,
  };
}

function readStoredSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function writeStoredSession(session: Session | null): void {
  if (typeof window === "undefined") return;
  try {
    if (session) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function createQueryBuilder(table: string) {
  let op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  let payload: Row | Row[] | null = null;
  const filters: Array<(row: Row) => boolean> = [];
  let orderBy: { col: string; ascending: boolean } | null = null;
  let limitCount: number | null = null;
  let mode: "many" | "single" | "maybeSingle" = "many";

  const ensureTable = (): Row[] => {
    if (!tables[table]) tables[table] = [];
    return tables[table];
  };

  const execute = (): { data: unknown; error: null } => {
    const rows = ensureTable();
    if (op === "insert" || op === "upsert") {
      const items = Array.isArray(payload) ? payload : payload ? [payload] : [];
      const inserted = items.map((item) => ({
        id: item["id"] ?? crypto.randomUUID(),
        created_at: item["created_at"] ?? new Date().toISOString(),
        ...item,
      }));
      rows.push(...inserted);
      return {
        data: mode === "many" ? inserted : (inserted[0] ?? null),
        error: null,
      };
    }

    if (op === "update") {
      const patch = (Array.isArray(payload) ? payload[0] : payload) ?? {};
      const updated: Row[] = [];
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (row && filters.every((fn) => fn(row))) {
          const next = { ...row, ...patch };
          rows[i] = next;
          updated.push(next);
        }
      }
      return {
        data: mode === "many" ? updated : (updated[0] ?? null),
        error: null,
      };
    }

    if (op === "delete") {
      const remaining: Row[] = [];
      const deleted: Row[] = [];
      for (const row of rows) {
        if (filters.every((fn) => fn(row))) deleted.push(row);
        else remaining.push(row);
      }
      tables[table] = remaining;
      return {
        data: mode === "many" ? deleted : (deleted[0] ?? null),
        error: null,
      };
    }

    let matched = rows.filter((row) => filters.every((fn) => fn(row)));
    if (orderBy) {
      const { col, ascending } = orderBy;
      matched = [...matched].sort((a, b) => {
        const av = a[col];
        const bv = b[col];
        const cmp = String(av ?? "").localeCompare(String(bv ?? ""));
        return ascending ? cmp : -cmp;
      });
    }
    if (limitCount != null) {
      matched = matched.slice(0, limitCount);
    }

    if (mode === "single" || mode === "maybeSingle") {
      return { data: matched[0] ?? null, error: null };
    }
    return { data: matched, error: null };
  };

  const builder: Record<string, unknown> = {
    select: () => {
      if (op === "select") op = "select";
      return builder;
    },
    insert: (values: Row | Row[]) => {
      op = "insert";
      payload = values;
      return builder;
    },
    update: (values: Row) => {
      op = "update";
      payload = values;
      return builder;
    },
    upsert: (values: Row | Row[]) => {
      op = "upsert";
      payload = values;
      return builder;
    },
    delete: () => {
      op = "delete";
      return builder;
    },
    eq: (col: string, value: unknown) => {
      filters.push((row) => row[col] === value);
      return builder;
    },
    neq: (col: string, value: unknown) => {
      filters.push((row) => row[col] !== value);
      return builder;
    },
    in: (col: string, values: unknown[]) => {
      filters.push((row) => values.includes(row[col]));
      return builder;
    },
    gt: (col: string, value: unknown) => {
      filters.push((row) => Number(row[col]) > Number(value));
      return builder;
    },
    gte: (col: string, value: unknown) => {
      filters.push((row) => Number(row[col]) >= Number(value));
      return builder;
    },
    lt: (col: string, value: unknown) => {
      filters.push((row) => Number(row[col]) < Number(value));
      return builder;
    },
    lte: (col: string, value: unknown) => {
      filters.push((row) => Number(row[col]) <= Number(value));
      return builder;
    },
    order: (col: string, opts?: { ascending?: boolean }) => {
      orderBy = { col, ascending: opts?.ascending ?? true };
      return builder;
    },
    limit: (n: number) => {
      limitCount = n;
      return builder;
    },
    single: () => {
      mode = "single";
      return builder;
    },
    maybeSingle: () => {
      mode = "maybeSingle";
      return builder;
    },
    then: (
      onFulfilled?: (val: { data: unknown; error: null }) => unknown,
      onRejected?: (err: unknown) => unknown,
    ) => Promise.resolve(execute()).then(onFulfilled, onRejected),
  };

  return builder;
}

export function createMockSupabaseClient(): SupabaseClient<Database> {
  let currentSession: Session | null = readStoredSession();
  const listeners = new Set<(event: AuthChangeEvent, session: Session | null) => void>();

  const emit = (event: AuthChangeEvent, session: Session | null) => {
    currentSession = session;
    writeStoredSession(session);
    for (const cb of listeners) {
      try {
        cb(event, session);
      } catch {
        // Ignore subscriber errors
      }
    }
  };

  const mock = {
    auth: {
      getSession: async () => ({ data: { session: currentSession }, error: null }),
      getUser: async () => ({ data: { user: currentSession?.user ?? null }, error: null }),
      getClaims: async () => ({
        data: currentSession ? { claims: { sub: currentSession.user.id } } : null,
        error: null,
      }),
      onAuthStateChange: (cb: (event: AuthChangeEvent, session: Session | null) => void) => {
        listeners.add(cb);
        queueMicrotask(() => cb("INITIAL_SESSION", currentSession));
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                listeners.delete(cb);
              },
            },
          },
        };
      },
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
        const key = email.trim().toLowerCase();
        const demo = DEMO_ACCOUNTS[key];
        if (demo && demo.password === password) {
          const user = makeUser(demo.id, key, demo.fullName, demo.role);
          const session = makeSession(user);
          emit("SIGNED_IN", session);
          return { data: { user, session }, error: null };
        }
        const existing = (tables["profiles"] ?? []).find(
          (p) => String(p["email"] ?? "").toLowerCase() === key,
        );
        if (existing) {
          const roleRow = (tables["user_roles"] ?? []).find((r) => r["user_id"] === existing["id"]);
          const user = makeUser(
            String(existing["id"]),
            key,
            String(existing["full_name"] ?? key),
            String(roleRow?.["role"] ?? "renter"),
          );
          const session = makeSession(user);
          emit("SIGNED_IN", session);
          return { data: { user, session }, error: null };
        }
        return {
          data: { user: null, session: null },
          error: { message: "Demo fallback active: use one of the Demo accounts or create a new account." },
        };
      },
      signUp: async ({
        email,
        options,
      }: {
        email: string;
        password: string;
        options?: { data?: { full_name?: string; role?: string } };
      }) => {
        const key = email.trim().toLowerCase();
        const id = crypto.randomUUID();
        const fullName = options?.data?.full_name || key.split("@")[0] || "User";
        const role = options?.data?.role === "owner" ? "owner" : "renter";
        tables["profiles"]?.push({
          id,
          email: key,
          full_name: fullName,
          phone: null,
          verified: false,
          verification_status: "not_verified",
          is_business: false,
          business_name: null,
          created_at: new Date().toISOString(),
        });
        tables["user_roles"]?.push({ id: `role-${id}`, user_id: id, role });
        const user = makeUser(id, key, fullName, role);
        const session = makeSession(user);
        emit("SIGNED_IN", session);
        return { data: { user, session }, error: null };
      },
      signOut: async () => {
        emit("SIGNED_OUT", null);
        return { error: null };
      },
      resetPasswordForEmail: async () => ({ data: {}, error: null }),
    },
    from: (table: string) => createQueryBuilder(table),
    rpc: async (fn: string, args?: Record<string, unknown>) => {
      if (fn === "admin_set_role" && args) {
        const targetId = args["target_user_id"] ?? args["user_id"];
        const newRole = args["new_role"] ?? args["role"];
        if (targetId && newRole && tables["user_roles"]) {
          const existing = tables["user_roles"].find((r) => r["user_id"] === targetId);
          if (existing) existing["role"] = newRole;
          else tables["user_roles"].push({ id: `role-${String(targetId)}`, user_id: targetId, role: newRole });
        }
        return { data: null, error: null };
      }
      return { data: [], error: null };
    },
    storage: {
      from: () => ({
        upload: async () => ({ data: null, error: null }),
        getPublicUrl: () => ({ data: { publicUrl: "" } }),
      }),
    },
  };

  return mock as unknown as SupabaseClient<Database>;
}
