window.__ModuleLoader__.load({
  id: "dsh-afm-plugin",
  factory(require) {
    const React = require("react"),
      h = React.createElement,
      { useState, useEffect, useRef } = React;
    async function api(action, args = {}) {
      const response = await fetch("/afm-plugin/api", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-DSH-AFM": "1" },
        body: JSON.stringify({ action, args }),
      });
      const body = await response
        .json()
        .catch(() => ({ error: "DSH HTTP " + response.status }));
      if (!response.ok)
        throw Object.assign(Error(body.error), { code: body.code });
      return body.value;
    }
    const css =
      ".dsh-afm{height:100%;overflow:auto;box-sizing:border-box;padding:16px;font:14px/1.45 system-ui;color:inherit}.dsh-afm h2{margin:0 0 10px}.dsh-afm nav,.dsh-afm .row{display:flex;gap:5px;flex-wrap:wrap}.dsh-afm nav{border-bottom:1px solid #8885;margin-bottom:12px}.dsh-afm button,.dsh-afm input,.dsh-afm select,.dsh-afm textarea{font:inherit;color:inherit;background:transparent;border:1px solid #8886;padding:6px 9px;border-radius:7px}.dsh-afm button{cursor:pointer;margin:3px 3px 3px 0}.dsh-afm button:disabled{opacity:.5}.dsh-afm nav button{border:0}.dsh-afm nav [aria-current=true]{color:#4877ee;border-bottom:2px solid}.dsh-afm label{display:block;margin:8px 0}.dsh-afm label span,.dsh-afm small{display:block;font-size:12px;opacity:.8}.dsh-afm input,.dsh-afm textarea,.dsh-afm select{width:100%;box-sizing:border-box}.dsh-afm article{border:1px solid #8885;border-radius:9px;padding:10px;margin:8px 0;overflow-wrap:anywhere}.dsh-afm p{white-space:pre-wrap;overflow-wrap:anywhere}.dsh-afm .alert{color:#b75a31}.dsh-afm .model{display:flex;align-items:center}.dsh-afm iframe{width:100%;height:calc(100% - 48px);border:0}.dsh-afm a{color:#4877ee}.dsh-afm select option{color:CanvasText;background:Canvas}";
    function Panel({ sessionId, openDashboard }) {
      const [tab, tabTo] = useState("Запуски"),
        [home, H] = useState({ sources: [], projects: [], skills: [] }),
        [rows, R] = useState([]),
        [project, P] = useState(""),
        [details, D] = useState(null);
      const [location, L] = useState(""),
        [folder, F] = useState(""),
        [file, Q] = useState(""),
        [mode, M] = useState(""),
        [branch, B] = useState(""),
        [task, T] = useState("");
      const [busy, W] = useState(false),
        [error, E] = useState(""),
        [msg, N] = useState(""),
        [selected, S] = useState(null),
        [status, A] = useState(null);
      const [policy, Y] = useState({ mode: "ask", models: [] }),
        [choices, C] = useState([]),
        [reply, J] = useState(""),
        [job, G] = useState(null);
      const [matching, match] = useState(false),
        [supervision, supervise] = useState("auto"),
        [launchModels, setLaunchModels] = useState([]);
      const ticket = useRef({}),
        locked = useRef(false);
      async function reload() {
        const data = await api("home");
        H(data);
        P((p) => p || data.projects[0]?.id || "");
        return data;
      }
      async function act(fn) {
        if (locked.current) return;
        locked.current = true;
        W(true);
        E("");
        N("");
        try {
          await fn();
        } catch (e) {
          E(e.message);
        } finally {
          locked.current = false;
          W(false);
        }
      }
      useEffect(() => {
        reload().catch((e) => E(e.message));
      }, []);
      useEffect(() => {
        let alive = true;
        D(null);
        if (project)
          api("project", { id: project })
            .then((d) => {
              if (alive) D(d);
            })
            .catch((e) => E(e.message));
        return () => {
          alive = false;
        };
      }, [project, home.sources]);
      useEffect(() => {
        if (tab !== "Запуски" || !home.runtime?.binary) return;
        let alive = true,
          t;
        async function list() {
          try {
            const r = await api("list");
            if (alive) R(r);
          } catch (e) {
            if (alive) E(e.message);
          } finally {
            if (alive) t = setTimeout(list, 4500);
          }
        }
        list();
        return () => {
          alive = false;
          clearTimeout(t);
        };
      }, [tab, home.runtime?.binary]);
      useEffect(() => {
        if (!selected && tab !== "Новый запуск") return;
        let alive = true;
        api("models")
          .then((v) => {
            if (alive) C(v);
          })
          .catch((e) => E(e.message));
        return () => {
          alive = false;
        };
      }, [tab, selected?.key]);
      useEffect(() => {
        if (!selected) return;
        let alive = true,
          t;
        api("settings", { id: selected.runId })
          .then((v) => {
            if (alive) Y(v);
          })
          .catch((e) => E(e.message));
        async function poll() {
          try {
            const v = await api("status", { id: selected.runId }),
              p = await api("settings", { id: selected.runId });
            if (alive) {
              A(v);
              Y((y) => ({ ...y, note: p.note, error: p.error }));
            }
          } catch (e) {
            if (alive) E(e.message);
          } finally {
            if (alive) t = setTimeout(poll, 4500);
          }
        }
        poll();
        return () => {
          alive = false;
          clearTimeout(t);
        };
      }, [selected?.key]);
      useEffect(() => {
        if (!job?.busy) return;
        const t = setTimeout(
          () =>
            api("setupStatus")
              .then((j) => {
                G(j);
                if (!j.busy) reload().catch((e) => E(e.message));
              })
              .catch((e) => E(e.message)),
          1400,
        );
        return () => clearTimeout(t);
      }, [job]);
      const btn = (label, fn, disabled = false) =>
        h(
          "button",
          {
            type: "button",
            disabled: busy || disabled,
            onClick: () => act(fn),
          },
          label,
        );
      const input = (label, value, change, placeholder = "") =>
        h(
          "label",
          null,
          h("span", null, label),
          h("input", {
            value,
            placeholder,
            onChange: (e) => change(e.target.value),
          }),
        );
      const select = (label, value, change, options) =>
        h(
          "label",
          null,
          h("span", null, label),
          h(
            "select",
            { value, onChange: (e) => change(e.target.value) },
            options.map(([v, t]) => h("option", { key: v, value: v }, t)),
          ),
        );
      const choicesForRun = [
        ...(details?.flows || []).map((f) => [
          "Flow:" + f.file,
          f.name || f.file,
        ]),
        ...home.sources.flatMap((s) =>
          s.entries.map((p) => [
            "Pipeline:" + p.id,
            p.name + (p.version ? " · " + p.version : ""),
          ]),
        ),
      ];
      const entry = choicesForRun.some(([v]) => v === file)
        ? file
        : choicesForRun[0]?.[0] || "";
      async function add(loc) {
        const r = await api("addSource", { location: loc });
        await reload();
        if (r.error) throw Error(r.error);
        L("");
        N("Доступных пакетов: " + r.entries.length);
      }
      function councilEditor(members, change) {
        return h(
          React.Fragment,
          null,
          h(
            "datalist",
            { id: "afm-models" },
            choices.map((m) => h("option", { key: m, value: m })),
          ),
          members.map((model, i) =>
            h(
              "div",
              { className: "model", key: i },
              h("input", {
                "aria-label": "Модель " + (i + 1),
                list: "afm-models",
                placeholder: "provider/model",
                value: model,
                onChange: (e) =>
                  change(members.map((v, j) => (j === i ? e.target.value : v))),
              }),
              btn("×", () => change(members.filter((_, j) => j !== i))),
            ),
          ),
          btn("+ Добавить модель", () => change([...members, ""])),
        );
      }
      async function launch() {
        const i = entry.indexOf(":");
        const args = {
          projectId: project,
          kind: entry.slice(0, i),
          file: entry.slice(i + 1),
          task,
          session: sessionId,
          matchingImage: matching,
          supervision,
          models: launchModels,
          explicit: mode || undefined,
          branch: mode === "branch" ? branch : undefined,
          worktree: mode === "worktree" ? branch : undefined,
        };
        const plan = await api("preview", args);
        if (plan.effective.blocked) throw Error(plan.effective.blocked);
        const fingerprint = JSON.stringify(args);
        if (ticket.current.key !== fingerprint)
          ticket.current = { key: fingerprint, id: crypto.randomUUID() };
        args.requestId = ticket.current.id;
        let result;
        try {
          result = await api("start", args);
        } catch (e) {
          if (
            e.code !== "external_host" ||
            !confirm(
              "Для обновления списка проектов AFM просит перезапустить общий afm serve. Запущенные flow продолжат работу. Перезапустить?",
            )
          )
            throw e;
          result = await api("start", { ...args, confirmHostRestart: true });
        }
        if (result.state === "failed" || result.message)
          N(result.message || result.state);
        else N("Запуск " + (result.run_id || result.launch_id));
        ticket.current = {};
        tabTo("Запуски");
        R(await api("list"));
      }
      let content;
      if (tab === "Библиотека") {
        content = h(
          React.Fragment,
          null,
          h("h3", null, "Пайплайны"),
          btn("afm-pipelines · DevSpec и другие", () => add("@catalog")),
          btn("Добавить Release notes", () => add("@example")),
          input(
            "Папка или Git URL",
            location,
            L,
            "/path/to/pipelines или https://…",
          ),
          btn("Добавить источник", () => add(location), !location.trim()),
          home.sources.map((s) =>
            h(
              "article",
              { key: s.id },
              h("strong", null, s.kind === "git" ? "Git" : "Папка"),
              h("small", null, s.location),
              s.error && h("p", { className: "alert" }, s.error),
              s.entries.map((p) =>
                h(
                  "div",
                  { key: p.id },
                  btn(p.name + " · Запустить", () => {
                    Q("Pipeline:" + p.id);
                    tabTo("Новый запуск");
                  }),
                ),
              ),
              btn("Обновить", async () => {
                const v = await api("refresh", { id: s.id });
                await reload();
                if (v.error) throw Error(v.error);
              }),
              btn("Убрать", async () => {
                if (confirm("Убрать источник из общей библиотеки AFM?")) {
                  await api("remove", { id: s.id });
                  await reload();
                }
              }),
            ),
          ),
        );
      } else if (tab === "Новый запуск") {
        content = h(
          React.Fragment,
          null,
          select(
            "Проект",
            project,
            P,
            home.projects.map((p) => [p.id, p.name]),
          ),
          input("Добавить папку проекта", folder, F, "/absolute/path"),
          btn(
            "Добавить проект",
            async () => {
              const p = await api("addProject", { path: folder });
              await reload();
              P(p.id);
              F("");
            },
            !folder.trim(),
          ),
          select("Flow или пайплайн", entry, Q, choicesForRun),
          select(
            "Docker image",
            matching ? "matching" : "project",
            (v) => match(v === "matching"),
            [
              ["project", "Настройки проекта"],
              ["matching", "Официальный image версии AFM"],
            ],
          ),
          select("Сопровождение при старте", supervision, supervise, [
            ["auto", "Выбирает Supervisor"],
            ["ask", "Спрашивать меня"],
            ["solo", "Самостоятельно"],
            ["council", "Консенсус"],
          ]),
          ["auto", "council"].includes(supervision) &&
            councilEditor(launchModels, setLaunchModels),
          select("Рабочая копия", mode, M, [
            ["", "Как в AFM Desktop"],
            ["current", "Текущий checkout"],
            ["worktree", "Отдельный worktree"],
            ["branch", "Новая ветка в текущем checkout"],
          ]),
          ["worktree", "branch"].includes(mode) &&
            input(
              mode === "branch" ? "Имя новой ветки" : "Имя worktree",
              branch,
              B,
            ),
          h(
            "label",
            null,
            h("span", null, "Цель запуска"),
            h("textarea", { value: task, onChange: (e) => T(e.target.value) }),
          ),
          btn("Запустить", launch, !project || !entry),
        );
      } else if (tab === "Runtime") {
        content = h(
          React.Fragment,
          null,
          h("h3", null, "AFM Runtime"),
          h("p", null, home.runtime?.version || "AFM не установлен"),
          h("small", null, home.runtime?.binary),
          btn(
            "Установить последний AFM и Docker image",
            async () => G(await api("setup")),
            job?.busy,
          ),
          h("p", { role: "status" }, job?.message || home.setup?.message),
          btn("Перезапустить afm serve", async () => {
            if (
              confirm(
                "Перезапустить общий AFM host с установленным CLI? Активные запуски продолжат работать.",
              )
            ) {
              await api("restartHost");
              N("AFM host перезапущен.");
            }
          }),
        );
      } else if (tab === "Скиллы") {
        content = home.skills.map((s) =>
          h(
            "details",
            { key: s.name },
            h("summary", null, s.name),
            h("p", null, s.description),
            h("p", null, s.content),
          ),
        );
      } else {
        content = h(
          React.Fragment,
          null,
          !rows.length &&
            h(
              "p",
              null,
              home.runtime?.binary
                ? "Активных запусков пока нет."
                : "Откройте Runtime для установки AFM.",
            ),
          rows.map((r) =>
            h(
              "article",
              { key: r.key },
              r.can.open
                ? btn(r.name || r.runId, async () =>
                    openDashboard(
                      await api("open", {
                        id: r.runId,
                        instance: r.instanceId,
                      }),
                    ),
                  )
                : h("strong", null, r.name || r.runId),
              r.progress &&
                h(
                  "small",
                  null,
                  [
                    r.progress.done + " / " + r.progress.total,
                    ...r.progress.stages,
                    r.progress.question,
                  ]
                    .filter(Boolean)
                    .join(" · "),
                ),
              h(
                "small",
                null,
                [
                  r.status || r.launchState || r.state,
                  r.attention ? "Нужен ответ" : "",
                  r.projectRoot,
                ]
                  .filter(Boolean)
                  .join(" · "),
              ),
              btn(
                "Dashboard",
                async () =>
                  openDashboard(
                    await api("open", { id: r.runId, instance: r.instanceId }),
                  ),
                !r.can.open,
              ),
              btn(
                "Supervisor",
                () => {
                  A(null);
                  S(r);
                },
                !r.apiLive,
              ),
            ),
          ),
          selected &&
            h(
              "article",
              null,
              h("h3", null, selected.name || selected.runId),
              h(
                "small",
                null,
                "Активные стадии: " + (status?.active_stages || []).join(", "),
              ),
              select(
                "Supervisor",
                policy.mode,
                (m) => Y({ ...policy, mode: m }),
                [
                  ["auto", "Выбирает Supervisor"],
                  ["solo", "Самостоятельно"],
                  ["ask", "Спрашивать меня"],
                  ["council", "Консенсус"],
                ],
              ),
              ["auto", "council"].includes(policy.mode) &&
                councilEditor(policy.models, (models) =>
                  Y({ ...policy, models }),
                ),
              btn("Применить", async () => {
                await api("policy", {
                  id: selected.runId,
                  mode: policy.mode,
                  models: policy.models,
                  session: sessionId,
                });
                N("Настройки сохранены");
              }),
              policy.note && h("p", null, policy.note),
              policy.error && h("p", { className: "alert" }, policy.error),
              status?.pending_actions?.map((q) =>
                h(
                  "div",
                  { key: q.id },
                  h("strong", null, q.question || q.type),
                  q.question_id &&
                    h(
                      React.Fragment,
                      null,
                      (q.options || []).map((o) => btn(o, () => answer(q, o))),
                      q.allow_custom !== false && input("Ответ", reply, J),
                      q.allow_custom !== false &&
                        btn("Ответить", () => answer(q, reply), !reply.trim()),
                    ),
                ),
              ),
            ),
        );
      }
      async function answer(q, text) {
        await api("reply", {
          id: selected.runId,
          question: q.id,
          answer: text,
        });
        J("");
        A(await api("status", { id: selected.runId }));
      }
      return h(
        "section",
        { className: "dsh-afm" },
        h("style", null, css),
        h(
          React.Fragment,
          null,
          h("h2", null, "AFM"),
          h(
            "nav",
            null,
            ["Запуски", "Новый запуск", "Библиотека", "Скиллы", "Runtime"].map(
              (t) =>
                h(
                  "button",
                  {
                    key: t,
                    "aria-current": tab === t,
                    onClick: () => {
                      tabTo(t);
                      E("");
                      N("");
                    },
                  },
                  t,
                ),
            ),
          ),
          busy && h("small", null, "Выполняется…"),
          error && h("p", { role: "alert", className: "alert" }, error),
          msg && h("p", { role: "status" }, msg),
          content,
        ),
      );
    }
    return {
      inject: ["slots", "sidebarRightTabs", "sidebarRight"],
      apply(ctx) {
        const id = "dsh-afm-plugin/panel";
        ctx.effect(() =>
          ctx.sidebarRightTabs.register({
            id,
            kind: "afm",
            priority: "extension",
            title: () => "AFM",
            guide: [
              {
                order: 12,
                title: () => "AFM",
                description: () => "Запуски, библиотека и Supervisor",
                icon: () => h("b", null, "A"),
              },
            ],
          }),
        );
        ctx.slots.inject("sidebar.right.pane.tab", () =>
          ctx.slots.register(
            {
              name: "sidebar.right.pane.tab",
              key: id,
              inject: () => ({
                openDashboard: (url) =>
                  ctx.sidebarRight.openTab("browser", { params: { url } }),
              }),
            },
            Panel,
          ),
        );
        ctx.slots.inject("conversation.header.leading", () =>
          ctx.slots.register(
            { name: "conversation.header.leading", id: "dsh-afm-plugin/open" },
            () =>
              h(
                "button",
                {
                  onClick: () => ctx.sidebarRight.openTab("afm"),
                  title: "AFM · Запуски и библиотека",
                },
                "AFM",
              ),
          ),
        );
      },
    };
  },
});
