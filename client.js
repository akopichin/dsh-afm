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
      const [tab, tabTo] = useState("Runs"),
        [home, H] = useState({ sources: [], projects: [], skills: [] }),
        [rows, R] = useState([]),
        [endpoint, setEndpoint] = useState(""),
        [listRevision, refreshList] = useState(0),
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
        if (tab !== "Runs" || !home.runtime?.binary) return;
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
      }, [tab, home.runtime?.binary, listRevision]);
      useEffect(() => {
        if (!selected && tab !== "New run") return;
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
      function cancelControls(run) {
        const args = { id: run.runId, instance: run.instanceId };
        if (run.can.cancel && !run.cancelRequested) {
          return btn("Cancel run", async () => {
            await api("cancelRun", args);
            if (selected?.key === run.key) S(null);
            N("Cancellation requested for " + run.runId + ".");
            R(await api("list"));
          });
        }
        if (!run.cancelRequested) return null;
        if (run.apiLive || run.launchState !== "exited")
          return h("small", null, "Waiting for AFM to confirm the stop…");
        const key = "dsh-afm:cancel-files:" + run.key;
        const decision = localStorage.getItem(key);
        if (decision)
          return h(
            "small",
            null,
            decision === "deleted" ? "Run files deleted." : "Run files kept.",
          );
        return h(
          "div",
          null,
          h("p", null, "Run stopped. Delete .afm/runs/" + run.runId + "/?"),
          btn("Keep files", () => {
            localStorage.setItem(key, "kept");
            N("Run files kept.");
          }),
          btn("Delete run files", async () => {
            await api("deleteCancelledRunFiles", args);
            localStorage.setItem(key, "deleted");
            N("Run files deleted.");
          }),
        );
      }
      async function add(loc) {
        const r = await api("addSource", { location: loc });
        await reload();
        if (r.error) throw Error(r.error);
        L("");
        N("Available packages: " + r.entries.length);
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
                "aria-label": "Model " + (i + 1),
                list: "afm-models",
                placeholder: "provider/model",
                value: model,
                onChange: (e) =>
                  change(members.map((v, j) => (j === i ? e.target.value : v))),
              }),
              btn("×", () => change(members.filter((_, j) => j !== i))),
            ),
          ),
          btn("+ Add model", () => change([...members, ""])),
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
              "Restart the shared AFM host to refresh the project list? Active runs will continue.",
            )
          )
            throw e;
          result = await api("start", { ...args, confirmHostRestart: true });
        }
        if (result.state === "failed" || result.message)
          N(result.message || result.state);
        else N("Run " + (result.run_id || result.launch_id));
        ticket.current = {};
        tabTo("Runs");
        R(await api("list"));
      }
      let content;
      if (tab === "Library") {
        content = h(
          React.Fragment,
          null,
          h("h3", null, "Pipelines"),
          btn("Add afm-pipelines catalog", () => add("@catalog")),
          btn("Add release notes example", () => add("@example")),
          input(
            "Folder path or Git URL",
            location,
            L,
            "/path/to/pipelines or https://…",
          ),
          btn("Add source", () => add(location), !location.trim()),
          home.sources.map((s) =>
            h(
              "article",
              { key: s.id },
              h("strong", null, s.kind === "git" ? "Git" : "Folder"),
              h("small", null, s.location),
              s.error && h("p", { className: "alert" }, s.error),
              s.entries.map((p) =>
                h(
                  "div",
                  { key: p.id },
                  btn(p.name + " · Start run", () => {
                    Q("Pipeline:" + p.id);
                    tabTo("New run");
                  }),
                ),
              ),
              btn("Refresh", async () => {
                const v = await api("refresh", { id: s.id });
                await reload();
                if (v.error) throw Error(v.error);
              }),
              btn("Remove", async () => {
                if (
                  confirm("Remove this source from the shared AFM library?")
                ) {
                  await api("remove", { id: s.id });
                  await reload();
                }
              }),
            ),
          ),
        );
      } else if (tab === "New run") {
        content = h(
          React.Fragment,
          null,
          select(
            "Project",
            project,
            P,
            home.projects.map((p) => [p.id, p.name]),
          ),
          input("Project folder", folder, F, "/absolute/path"),
          btn(
            "Add project",
            async () => {
              const p = await api("addProject", { path: folder });
              await reload();
              P(p.id);
              F("");
            },
            !folder.trim(),
          ),
          select("Flow or pipeline", entry, Q, choicesForRun),
          select(
            "Docker image",
            matching ? "matching" : "project",
            (v) => match(v === "matching"),
            [
              ["project", "Use project settings"],
              ["matching", "Official image matching the AFM host"],
            ],
          ),
          select("Supervisor mode at launch", supervision, supervise, [
            ["auto", "Automatic"],
            ["ask", "Ask me"],
            ["solo", "Autonomous"],
            ["council", "Model council"],
          ]),
          ["auto", "council"].includes(supervision) &&
            councilEditor(launchModels, setLaunchModels),
          select("Git mode", mode, M, [
            ["", "Use AFM Desktop settings"],
            ["current", "Current checkout"],
            ["worktree", "Separate worktree"],
            ["branch", "New branch in current checkout"],
          ]),
          ["worktree", "branch"].includes(mode) &&
            input(
              mode === "branch" ? "New branch name" : "Worktree name",
              branch,
              B,
            ),
          h(
            "label",
            null,
            h("span", null, "Run goal"),
            h("textarea", { value: task, onChange: (e) => T(e.target.value) }),
          ),
          btn("Start run", launch, !project || !entry),
        );
      } else if (tab === "Runtime") {
        content = h(
          React.Fragment,
          null,
          h("h3", null, "AFM Runtime"),
          h("p", null, home.runtime?.version || "AFM is not installed"),
          h("small", null, home.runtime?.binary),
          btn(
            "Install latest AFM and Docker image",
            async () => G(await api("setup")),
            job?.busy,
          ),
          h("p", { role: "status" }, job?.message || home.setup?.message),
          btn("Restart afm serve", async () => {
            if (
              confirm(
                "Restart the shared AFM host with the installed CLI? Active runs will continue.",
              )
            ) {
              await api("restartHost");
              N("AFM host restarted.");
            }
          }),
        );
      } else if (tab === "Skills") {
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
        const hiddenKey = (r) => "dsh-afm:hidden-run:" + r.key;
        const visible = rows.filter(
          (r) => !r.finished || !localStorage.getItem(hiddenKey(r)),
        );
        content = h(
          React.Fragment,
          null,
          h(
            "form",
            {
              onSubmit: (event) => {
                event.preventDefault();
                act(async () => {
                  await api("attach", { endpoint: endpoint.trim() });
                  setEndpoint("");
                  refreshList((revision) => revision + 1);
                  N("Run connected.");
                });
              },
            },
            input(
              "Local run URL",
              endpoint,
              setEndpoint,
              "http://localhost:63439",
            ),
            h(
              "button",
              {
                type: "submit",
                disabled: busy || !endpoint.trim() || !home.runtime?.binary,
              },
              "Connect run",
            ),
          ),
          h("small", null, "A new live app opens automatically in DSH Browser when ready. It is separate from the agent's Chrome window."),
          !visible.length &&
            h(
              "p",
              null,
              home.runtime?.binary
                ? "No runs to show."
                : "Open Runtime to install AFM.",
            ),
          visible.map((r) =>
            h(
              "article",
              { key: r.key },
              r.finished &&
                (r.instanceId || r.runId) &&
                h(
                  "button",
                  {
                    type: "button",
                    title: "Hide finished run",
                    "aria-label":
                      "Hide finished run " +
                      (r.name || r.runId || r.instanceId),
                    style: { float: "right" },
                    disabled: busy,
                    onClick: () =>
                      act(() => {
                        localStorage.setItem(hiddenKey(r), "1");
                        if (selected?.key === r.key) S(null);
                        R((current) =>
                          current.filter(
                            (item) => item.key !== r.key || !item.finished,
                          ),
                        );
                      }),
                  },
                  "×",
                ),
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
                  r.attention ? "Needs a reply" : "",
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
              r.liveApp && btn("Live app", () => openDashboard(r.liveApp)),
              r.origin === "desktop" && r.state === "running" && !r.liveApp &&
                h("small", null, "Live app: waiting for a reachable Docker app port."),
              btn(
                "Supervisor",
                () => {
                  A(null);
                  S(r);
                },
                !r.apiLive,
              ),
              cancelControls(r),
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
                "Active stages: " + (status?.active_stages || []).join(", "),
              ),
              select(
                "Supervisor",
                policy.mode,
                (m) => Y({ ...policy, mode: m }),
                [
                  ["auto", "Automatic"],
                  ["solo", "Autonomous"],
                  ["ask", "Ask me"],
                  ["council", "Model council"],
                ],
              ),
              ["auto", "council"].includes(policy.mode) &&
                councilEditor(policy.models, (models) =>
                  Y({ ...policy, models }),
                ),
              btn("Apply", async () => {
                await api("policy", {
                  id: selected.runId,
                  mode: policy.mode,
                  models: policy.models,
                  session: sessionId,
                });
                N("Settings saved");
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
                      q.allow_custom !== false && input("Reply", reply, J),
                      q.allow_custom !== false &&
                        btn(
                          "Send reply",
                          () => answer(q, reply),
                          !reply.trim(),
                        ),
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
            ["Runs", "New run", "Library", "Skills", "Runtime"].map((t) =>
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
          busy && h("small", null, "Working…"),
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
        ctx.effect(() => {
          let active = true;
          let timer;
          let initialized = false;
          async function watchLiveApps() {
            try {
              const rows = await api("list");
              if (!active) return;
              const ready = rows.filter((row) => row.liveApp && row.state === "running");
              const sessionId = ctx.sidebarRight.mounted.getSnapshot();
              const seenKey = (row) => "dsh-afm:live-app:" + row.key + ":" + row.liveApp;
              if (!initialized) {
                // Existing runs do not steal focus when the plugin loads.
                initialized = true;
                for (const row of ready) localStorage.setItem(seenKey(row), "1");
              } else {
                const next = ready.find((row) =>
                  row.session && row.session === sessionId && !localStorage.getItem(seenKey(row)),
                );
                if (next) {
                  ctx.sidebarRight.openTab("browser", { params: { url: next.liveApp } });
                  localStorage.setItem(seenKey(next), "1");
                }
              }
            } catch {
              // The host or browser tab may be unavailable; retry while mounted.
            } finally {
              if (active) timer = setTimeout(watchLiveApps, 5000);
            }
          }
          watchLiveApps();
          return () => {
            active = false;
            clearTimeout(timer);
          };
        });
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
                description: () => "Runs, pipeline library and supervisor",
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
                sessionId: ctx.sidebarRight.mounted.getSnapshot(),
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
                  title: "AFM runs and library",
                },
                "AFM",
              ),
          ),
        );
      },
    };
  },
});
