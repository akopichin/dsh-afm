# AFM for DeepSeek Harness

Run an AFM pipeline from a DeepSeek Harness conversation, follow its stages in the sidebar, and open the live AFM Dashboard when a stage needs attention. AFM owns the run, so you can quit Desktop and return to it later. The plugin works with the same projects, pipeline library and Git launch modes as AFM Desktop. [AFM](https://github.com/akopichin/afm) · [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)

## Install from GitHub

Version **0.3.0** supports **DeepSeek Harness Desktop 0.2.2-rc.5 through 1.0.0**. To install or update from Desktop, open **Plugins → Add plugin**, enter `github:akopichin/dsh-afm#v0.3.0`, and click **Install**.

For a terminal installation, open Desktop once to initialize its profile, then quit it completely (⌘Q on macOS) and run:

```sh
dsh plugin --profile desktop add 'git+https://github.com/akopichin/dsh-afm.git#v0.3.0'
```

Reopen Desktop and click **AFM** in the conversation header. You can also open it from the right sidebar’s tab picker. The plugin ships prebuilt.

If you already installed the local development copy, remove the linked package from the profile before running the GitHub command:

```sh
dsh plugin --profile desktop remove dsh-afm-plugin
```

## Run your first pipeline

1. **Set up AFM.** Open **Runtime**. If you already have a compatible AFM CLI on your PATH, the plugin can use it. To install a private copy, start Docker and click **Install latest AFM and Docker image**. The installer downloads the latest stable AFM CLI, verifies the release checksum and binary version, and pulls the matching Docker image. It supports macOS and Linux on arm64 and amd64. If a shared host is already running, **Restart afm serve** switches it to the selected CLI.
2. **Add the pipeline catalog.** Open **Library** and click **Add afm-pipelines catalog**. The plugin scans the repository and lists its packages individually. Use **Refresh** to pick up catalog changes. You can also add your own package folder by absolute path, add a Git URL, or try the bundled release-notes example. [Browse afm-pipelines](https://github.com/akopichin/afm-pipelines)
3. **Choose the project and task.** Open **New run**, add your project directory, and select a flow or pipeline. For example, select **review** and the **current checkout** to review uncommitted work. For a DevSpec change, select **dev-spec**, give it a goal, and choose a **named worktree** to keep the work separate.
4. **Follow the run.** Under **Runs**, click its name to open the Dashboard in a DSH Browser tab. While DSH is open, the plugin checks running plugin-managed Docker runs and automatically opens a newly reachable live app in another DSH Browser tab when its originating conversation is on screen (once per run and app URL). Existing live apps at plugin startup do not steal focus; use the **Live app** button to open or reopen them. The app tab is a separate browser session from the agent's managed Chrome. New AFM hosts launched by this plugin run Chrome headlessly to avoid an external window. Restart an already running plugin-owned host and start a new run for this to take effect; existing runs and hosts owned by another app retain their own browser settings. Use the Dashboard for logs, artifacts, approvals and retries.

### Connect to an existing run

In **AFM → Runs**, paste the running AFM process’s local HTTP address into **Local run URL** and click **Connect run**. Both `http://127.0.0.1:63439` and `localhost:63439` work. Use the port printed by your run. For a dashboard run, click its name to open the Dashboard.

Active runs appear first and finished runs appear last. Click **×** on a finished run to hide it in this DSH profile. The choice persists after reopening the panel and preserves the run’s files and AFM history.

### Active runs strip

While a run is active, a strip across the top of the window shows it as a coloured square with the initials of its project (`search-orion` is **SO**) and a progress line. Runs of one project differ in colour. Hover to see the run name, project folder and current stage. An orange dot means that the run needs a reply. Runs started from a terminal appear as well once the AFM host has found them.

Click a square to open the run's dashboard in a window over DSH.

| Keys (macOS Desktop) | Action |
| --- | --- |
| Hold ⌘ | Show the run numbers on the squares |
| ⌘1 … ⌘9 | Open the run; press again to close it |
| ⌘⇧F | Full screen and back |
| Esc | Close the window. Once you click inside the dashboard, Esc belongs to the dashboard: use ⌘ and the run number, or **Close** |

You can change these keys in the DSH shortcut settings.

The window uses the embedded browser of DSH Desktop, which DSH does not document for plugins. If a DSH version changes it, the dashboard opens in a Browser tab instead. In the Web profile it opens in a new tab of your browser.

### What you can run from afm-pipelines

| Pipeline | Use it for |
| --- | --- |
| `dev-spec` | Take a change from an approved specification through implementation and verification. |
| `dev-pipeline` | Plan, implement, review, exercise and document a project change. |
| `review` | Get independent reviews and a ranked list of findings. |
| `refactor` | Compare architecture proposals and agree on a refactoring plan. |
| `product-prototype-build` | Turn product scenarios into a validated interactive prototype and design handoff. |
| `figma-to-web` | Implement agreed Figma frames and compare the result in Chrome. |

Each package declares its own tools and agent requirements. Configure the credentials used by its agents in AFM. The Supervisor uses the model providers configured in DSH. [Pipeline requirements and setup](https://github.com/akopichin/afm-pipelines#readme)

Use **Cancel run** on an active managed run to stop it. Once AFM confirms the process has exited, choose **Keep files** or **Delete run files**. Deletion removes only the selected project’s `.afm/runs/<run-id>/` directory. The Git branch, worktree, and other runs are preserved.

## Worktrees and supervision

At launch, choose the AFM Desktop Git policy, the current checkout, a separate named worktree, or a new branch in the current checkout. You can also choose the project’s Docker image or the official image matching the AFM host.

The **Supervisor** settings apply per run and can be changed while a question is open:

| Mode | How questions are handled |
| --- | --- |
| Automatic | The supervisor uses the run goal to decide whether to answer, ask you, or consult the configured council. |
| Autonomous | The supervisor answers delegated questions it can resolve and escalates uncertainty. |
| Ask me | Open questions are sent to the associated DSH conversation. You can also answer from the panel. |
| Council | Add any number of distinct `provider/model` routes. Members give independent opinions and review the other proposals. The supervisor presents options and tradeoffs for your decision. |

A council with **N > 1** members uses **2N + 1 model calls** per question. Supervision runs while DSH is open and resumes when it reopens. AFM continues executing independently and enforces its own approval gates.

## Use it from chat

Register the chat workspace as an AFM project in the panel, then ask, for example:

> List the pipelines available for this project. Start the review pipeline in my current checkout and ask me when it needs a decision.

The bundle registers `afm_library`, `afm_start`, `afm_status` and `afm_reply`, plus six skills for flow architecture, authoring, reliability review, troubleshooting, optimization and supervision.

## Develop locally

```sh
git clone https://github.com/akopichin/dsh-afm.git
cd dsh-afm
node --test tests/*.test.js
./install.sh
```

The helper links this directory into the Desktop profile. Keep the checkout in place for local development. Use `./install.sh web` to target the Web profile. To uninstall, quit DSH and run `dsh plugin --profile desktop remove dsh-afm-plugin`.

The package contains the host and browser entries, bundled Desktop controller, skills and example pipeline. The plugin stores its private CLI and supervision state in `.runtime/` inside its installed directory. Docker manages its image layers. AFM stores its projects, catalog registrations and run journals in the standard AFM locations. [Bundled license notices](vendor/THIRD-PARTY-NOTICES.txt)
