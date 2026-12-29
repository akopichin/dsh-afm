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
    // Active runs: the strip across the top of the window and the dashboard window it opens.
    const barCss =
      // The frame gives up the height only while the strip is on screen.
      "div:has(>[data-shell-overlay] .dsh-afm-bar){padding-top:calc(var(--dsh-windows-titlebar-height,0px) + 48px)!important}div:has(>[data-shell-overlay] .dsh-afm-bar)>[data-shell-leading]{top:calc(var(--dsh-windows-titlebar-height,0px) + 59px)}" +
      ".dsh-afm-bar{position:absolute;top:var(--dsh-windows-titlebar-height,0px);left:0;right:0;height:48px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:10px;padding:0 88px;border-bottom:1px solid #8882;background:var(--dsw-alias-bg-base,Canvas);color:var(--dsw-alias-label-primary,CanvasText);-webkit-app-region:drag}" +
      ".dsh-afm-chip{position:relative;-webkit-app-region:no-drag}.dsh-afm-chip>button{position:relative;display:block;width:34px;height:34px;padding:0;border:0;border-radius:10px;background:linear-gradient(145deg,var(--from),var(--to));color:#fff;font:650 13px/34px system-ui;letter-spacing:.3px;text-align:center;box-shadow:0 1px 3px #0003,inset 0 1px 0 #ffffff40;cursor:pointer;transition:transform .12s,box-shadow .12s}.dsh-afm-chip>button:hover{transform:translateY(-1px) scale(1.05);box-shadow:0 4px 10px #0004,inset 0 1px 0 #ffffff40}.dsh-afm-chip>button[aria-pressed=true],.dsh-afm-chip>button:focus-visible{outline:2px solid var(--from);outline-offset:2px}" +
      ".dsh-afm-chip i{position:absolute;left:7px;right:7px;bottom:4px;height:2px;border-radius:2px;background:#ffffff4d;overflow:hidden}.dsh-afm-chip i::after{content:'';display:block;width:var(--done);height:100%;background:#fff}" +
      ".dsh-afm-chip>button.wait::after{content:'';position:absolute;top:-3px;right:-3px;width:9px;height:9px;border:2px solid var(--dsw-alias-bg-base,Canvas);border-radius:50%;background:#ff8a1f;animation:dsh-afm-wait 1.6s ease-in-out infinite}@keyframes dsh-afm-wait{50%{transform:scale(1.25)}}@media (prefers-reduced-motion:reduce){.dsh-afm-chip>button,.dsh-afm-chip>button.wait::after{transition:none;animation:none}}" +
      ".dsh-afm-tip{display:none;position:absolute;top:42px;left:50%;transform:translateX(-50%);width:max-content;max-width:420px;padding:9px 12px;border:1px solid #8883;border-radius:10px;background:var(--dsw-alias-bg-base,Canvas);box-shadow:0 8px 24px #0003;font:12px/1.5 system-ui;overflow-wrap:anywhere;pointer-events:none}.dsh-afm-tip b,.dsh-afm-tip span{display:block}.dsh-afm-tip span{opacity:.7}.dsh-afm-chip:hover .dsh-afm-tip,.dsh-afm-chip>button:focus-visible+.dsh-afm-tip{display:block}";
    const windowCss =
      ".dsh-afm-window{position:fixed;inset:0;margin:auto;width:min(1280px,92vw);height:88vh;max-width:none;max-height:none;padding:0;border:1px solid #8885;border-radius:12px;overflow:hidden;background:var(--dsw-alias-bg-base,Canvas);color:var(--dsw-alias-label-primary,CanvasText);box-shadow:0 20px 60px #0006;-webkit-app-region:no-drag}.dsh-afm-window[open]{display:flex;flex-direction:column}.dsh-afm-window::backdrop{background:#0006}.dsh-afm-window.full{width:100vw;height:100vh;border:0;border-radius:0}" +
      ".dsh-afm-window header{display:flex;align-items:center;gap:8px;height:40px;flex:none;box-sizing:border-box;padding:0 8px 0 14px;border-bottom:1px solid #8883;font:13px/1 system-ui}[data-platform=darwin]:not([data-fullscreen]) .dsh-afm-window.full header{padding-left:88px}.dsh-afm-window header b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dsh-afm-window header button{height:28px;padding:0 10px;border:1px solid #8886;border-radius:7px;background:none;color:inherit;font:inherit;cursor:pointer}.dsh-afm-window main{position:relative;flex:1;min-height:0;display:flex}.dsh-afm-window webview{flex:1;border:0}.dsh-afm-window p{position:absolute;inset:0;margin:auto;height:20px;text-align:center;font:13px/1.5 system-ui;opacity:.7}";
    const runTitle = (run) =>
      run.name || String(run.runId).replace(/-\d{8}-\d{6}-[0-9a-f]+$/, "");
    // Initials of the project: search-orion becomes SO. Runs of one project differ in colour.
    const runInitials = (run) => {
      const root = String(run.projectRoot || "").replace(/\/\.worktrees\/.*$/, "");
      const words = (root.split("/").filter(Boolean).at(-1) || runTitle(run)).match(/[\p{L}\p{N}]+/gu) || ["?"];
      return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
    };
    const colours = [
      ["#5b8cff", "#3a5fe0"], ["#a06bf5", "#7440d6"], ["#16a894", "#0b7a70"], ["#ee5d92", "#c93370"],
      ["#2f9fd8", "#1a70ad"], ["#e0703a", "#b84c1c"], ["#4ba35a", "#2c7a3d"], ["#7a86a3", "#535e7c"],
    ];

    function createRuns() {
      let state = { runs: [], openKey: null, keys: false };
      const listeners = new Set();
      const colourOf = new Map();
      function paint(rows) {
        for (const key of colourOf.keys()) if (!rows.some((row) => row.key === key)) colourOf.delete(key);
        const free = colours.filter((colour) => ![...colourOf.values()].includes(colour));
        for (const { key } of rows) if (!colourOf.has(key)) colourOf.set(key, free.shift() || colours[colourOf.size % colours.length]);
      }
      return {
        get: () => state,
        colour: (key) => colourOf.get(key),
        subscribe(listener) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        set(patch) {
          state = { ...state, ...patch };
          listeners.forEach((listener) => listener());
        },
        // Runs keep their place, so a number under ⌘ does not move to another run.
        update(rows) {
          const active = rows.filter((row) => !row.finished && row.apiLive && row.can?.open);
          const place = (row) => {
            const i = state.runs.findIndex((old) => old.key === row.key);
            return i < 0 ? Infinity : i;
          };
          const next = active
            .map((row, i) => ({ row, i, at: place(row) }))
            .sort((a, b) => (a.at === b.at ? a.i - b.i : a.at - b.at))
            .map(({ row }) => row);
          paint(next);
          if (JSON.stringify(next) !== JSON.stringify(state.runs)) this.set({ runs: next });
        },
      };
    }

    // DSH does not document this bridge, so a changed one counts as a missing one.
    function desktopBrowser() {
      const desktop = window.dshDesktop;
      const browser = desktop?.protocolVersion === 1 ? desktop.browser : null;
      return ["acquire", "release", "onOpenRequested"].every((name) => typeof browser?.[name] === "function")
        ? browser
        : null;
    }

    function createRunWindow({ runs, openTab }) {
      let current = null;
      function close() {
        const view = current;
        if (!view) return;
        current = null;
        view.cleanup.forEach((fn) => fn());
        view.dialog.remove();
        runs.set({ openKey: null });
      }
      function toggleFull() {
        if (!current) return;
        const full = current.dialog.classList.toggle("full");
        current.size.textContent = full ? "Restore" : "Full screen";
      }
      async function embed(view, browser, url) {
        const { lease, partition } = await browser.acquire("dsh-afm");
        const release = () => Promise.resolve(browser.release(lease)).catch(() => {});
        if (current !== view) return release();
        const page = document.createElement("webview");
        view.cleanup.push(() => page.remove(), release);
        page.setAttribute("name", lease);
        page.setAttribute("partition", partition);
        page.setAttribute("allowpopups", "");
        page.setAttribute("src", "about:blank#" + lease);
        // DSH passes shortcuts out of a page only when it carries this mark.
        page.dataset.sidebarBrowserFrame = "webview";
        view.cleanup.push(
          browser.onOpenRequested(lease, (link) => {
            close();
            openTab(link);
          }),
        );
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(Error("The browser did not start.")), 5000);
          view.cleanup.push(() => clearTimeout(timer));
          page.addEventListener("dom-ready", () => { clearTimeout(timer); resolve(); }, { once: true });
          view.body.append(page);
        });
        if (current !== view) return;
        view.note.remove();
        await page.loadURL(url);
      }
      async function open(run) {
        if (current?.key === run.key) return close();
        const full = current?.dialog.classList.contains("full");
        close();
        const browser = desktopBrowser();
        const make = (tag, props, ...children) => {
          const node = Object.assign(document.createElement(tag), props);
          node.append(...children);
          return node;
        };
        const title = runTitle(run);
        const size = make("button", { type: "button", onclick: toggleFull, title: "⌘⇧F" }, full ? "Restore" : "Full screen");
        const note = make("p", { role: "status" }, "Opening the dashboard…");
        const body = make("main", {}, note);
        const dialog = make(
          "dialog",
          { className: "dsh-afm-window" + (full ? " full" : ""), oncancel: close, onclose: close },
          make("style", {}, windowCss),
          make("header", {}, make("b", {}, title + " · " + (run.projectRoot || "")), size,
            make("button", { type: "button", onclick: close, title: "Esc" }, "Close")),
          body,
        );
        dialog.setAttribute("aria-label", "AFM run " + title);
        const view = { key: run.key, dialog, size, body, note, cleanup: [] };
        current = view;
        runs.set({ openKey: run.key });
        let url;
        try {
          if (browser) {
            document.body.append(dialog);
            dialog.showModal();
          }
          url = await api("open", { id: run.runId, instance: run.instanceId });
          if (current !== view) return;
          if (!browser) throw Error("No embedded browser.");
          await embed(view, browser, url);
        } catch (error) {
          if (current !== view || error?.code === "ERR_ABORTED") return;
          close();
          if (url) openTab(url);
          else console.error("AFM: could not open the run", error);
        }
      }
      return { open, close, toggleFull, isOpen: () => Boolean(current) };
    }

    function runBar(runs, runWindow) {
      return function RunBar() {
        const { runs: rows, openKey, keys } = React.useSyncExternalStore(runs.subscribe, runs.get);
        if (!rows.length) return null;
        return h(
          "div",
          { className: "dsh-afm-bar", role: "toolbar", "aria-label": "Active AFM runs" },
          h("style", null, barCss),
          rows.map((run, i) => {
            const question = run.progress?.question || (run.attention && "Needs a reply");
            const number = keys && i < 9;
            const [from, to] = runs.colour(run.key);
            const { done, total } = run.progress || {};
            return h(
              "div",
              { key: run.key, className: "dsh-afm-chip" },
              h(
                "button",
                {
                  type: "button",
                  className: question ? "wait" : "",
                  style: { "--from": from, "--to": to },
                  "aria-pressed": openKey === run.key,
                  "aria-label": runTitle(run) + (question ? ", needs a reply" : ""),
                  onClick: () => runWindow.open(run),
                },
                number ? i + 1 : runInitials(run),
                total > 0 && h("i", { style: { "--done": (100 * done) / total + "%" } }),
              ),
              h(
                "div",
                { className: "dsh-afm-tip", role: "tooltip" },
                h("b", null, runTitle(run)),
                h("span", null, run.projectRoot),
                run.progress &&
                  h("span", null, [run.progress.done + "/" + run.progress.total, ...run.progress.stages].join(" · ")),
                question && h("span", null, question),
              ),
            );
          }),
        );
      };
    }

    // ⌘ is part of every other shortcut, so the numbers wait for a deliberate hold.
    function showNumbersOnHold(runs) {
      let timer;
      const hide = () => {
        clearTimeout(timer);
        if (runs.get().keys) runs.set({ keys: false });
      };
      const down = (event) => {
        if (event.repeat) return;
        hide();
        if (event.key === "Meta") timer = setTimeout(() => runs.set({ keys: true }), 300);
      };
      const listeners = [["keydown", down], ["keyup", hide], ["blur", hide]];
      for (const [name, fn] of listeners) window.addEventListener(name, fn, true);
      return () => {
        clearTimeout(timer);
        for (const [name, fn] of listeners) window.removeEventListener(name, fn, true);
      };
    }

    function registerShortcuts(shortcuts, runs, runWindow) {
      const register = (id, label, code, modifiers, target) => {
        try {
          return shortcuts.register({
            id: "dsh-afm." + id,
            label: () => label,
            aliases: ["afm"],
            defaults: { "desktop:macos": { code, modifiers } },
            regions: ["page", "editable", "terminal"],
            modals: [],
            resolve: () => {
              const run = target();
              return run ? { status: "handled", run } : { status: "pass" };
            },
          });
        } catch (error) {
          console.warn("AFM: shortcut is unavailable", error); // Another command may own these keys.
          return () => {};
        }
      };
      const disposers = Array.from({ length: 9 }, (_, i) =>
        register("run" + (i + 1), "AFM run " + (i + 1), "Digit" + (i + 1), ["primary"], () => {
          const run = runs.get().runs[i];
          return run && (() => runWindow.open(run));
        }),
      );
      disposers.push(
        register("fullscreen", "AFM run: full screen", "KeyF", ["primary", "shift"], () =>
          runWindow.isOpen() ? runWindow.toggleFull : null,
        ),
      );
      return () => disposers.forEach((dispose) => dispose());
    }

    return {
      inject: ["slots", "sidebarRightTabs", "sidebarRight"],
      apply(ctx) {
        const id = "dsh-afm-plugin/panel";
        const runs = createRuns();
        const runWindow = createRunWindow({
          runs,
          openTab: (url) => {
            try {
              ctx.sidebarRight.openTab("browser", { params: { url } });
            } catch {
              window.open(url, "_blank", "noopener"); // The Web profile has no Browser tab.
            }
          },
        });
        ctx.effect(() => runWindow.close);
        ctx.slots.inject("shell.overlay", () =>
          ctx.slots.register({ name: "shell.overlay", id: "dsh-afm-plugin/runs" }, runBar(runs, runWindow)),
        );
        ctx.inject(["shortcuts"], (child) => {
          child.effect(() => showNumbersOnHold(runs));
          child.effect(() => registerShortcuts(child.shortcuts, runs, runWindow));
        });
        ctx.effect(() => {
          let active = true;
          let timer;
          let initialized = false;
          async function watchLiveApps() {
            try {
              const rows = await api("list");
              if (!active) return;
              runs.update(rows);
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
