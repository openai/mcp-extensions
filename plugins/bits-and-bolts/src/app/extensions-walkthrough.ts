
declare const __LOCAL_FILESYSTEM__: boolean;

type Guide = { target: string; text: string };
type Feature = {
  title: string;
  open: () => Promise<Guide | void> | Guide | void;
};
type Section = { title: string; items: (Feature | Section)[] };

/** Keep the feature tree aligned with the major sections of the spec. */
export function createExtensionsWalkthrough({
  menu,
  openLibrary,
  openPart,
  openSourceFile,
  openPluginDetails,
  openDeepLink,
  startConversation,
  runTool,
  fail,
}: {
  menu: HTMLDetailsElement;
  openLibrary: () => void;
  openPart: () => Promise<void>;
  openSourceFile: () => Promise<boolean>;
  openPluginDetails: () => Promise<boolean>;
  openDeepLink: () => Promise<boolean>;
  startConversation: (prompt: string) => Promise<void>;
  runTool: (name: string, args?: Record<string, unknown>) => Promise<void>;
  fail: (error: unknown) => void;
}) {
  const libraryGuide = (text: string, target = "#heading"): Guide => {
    openLibrary();
    return { target, text };
  };
  const partGuide = async (
    text: string,
    target = "#viewport",
  ): Promise<Guide> => {
    await openPart();
    return { target, text };
  };
  const details = async (text: string) => {
    if (!(await openPluginDetails())) return libraryGuide(text);
  };
  const features: Section[] = [
    {
      title: "MCP App Entrypoints",
      items: [
        {
          title: "Global entrypoint",
          open: () =>
            libraryGuide(
              "The sidebar entry opens this Parts Library. It stays available while you work.",
            ),
        },
        {
          title: "Thread entrypoint",
          open: () =>
            startConversation(
              "Open the Bits & Bolts Parts Tray beside this conversation.",
            ),
        },
        {
          title: "File extension entrypoint",
          open: () =>
            partGuide(
              "Open an STL, 3MF or STEP file with Bits & Bolts to use its file viewer.",
            ),
        },
        {
          title: "Deep link entrypoint",
          open: () =>
            partGuide(
              "Choose Copy part link from Part actions. Open the link in a local Desktop chat to view this part.",
              "#part-tools",
            ),
        },
        {
          title: "App-relative deep links",
          open: async () => {
            if (!(await openDeepLink()))
              return partGuide(
                "A plugin deep link opens this part directly instead of returning to the library.",
              );
          },
        },
      ],
    },
    {
      title: "Structured settings",
      items: [
        {
          title: "Read and update settings",
          open: () =>
            details(
              "Open Bits & Bolts plugin details, then Settings. Change units, the grid or the default view.",
            ),
        },
        {
          title: "Tool actions",
          open: () =>
            details(
              "Open Bits & Bolts plugin details, then Settings. Parts Library opens an app modal from the settings layout.",
            ),
        },
      ],
    },
    {
      title: "Sandbox permissions",
      items: [
        {
          title: "Microphone",
          open: async () => {
            await runTool("cad.view", { partId: "part_micro_controller" });
            return {
              target: "#viewport",
              text: "Click the microphone key and speak to see the waveform.",
            };
          },
        },
      ],
    },
    {
      title: "Display modes",
      items: [
        {
          title: "Inline and fullscreen",
          open: () =>
            startConversation(
              "Show the Codex Micro joystick cap inline with Bits & Bolts so I can inspect it.",
            ),
        },
      ],
    },
    {
      title: "Plugin onboarding",
      items: [
        {
          title: "Onboarding skill",
          open: () =>
            details(
              "Open Bits & Bolts plugin details and choose Set up. Onboarding asks for units and grid preferences.",
            ),
        },
      ],
    },
    {
      title: "ui/update-model-context Extensions",
      items: [
        {
          title: "Resource links",
          open: () =>
            libraryGuide(
              "Use a part's + button to attach its resource reference to the composer.",
              "#parts",
            ),
        },
        {
          title: "Titles and supported content",
          open: () =>
            partGuide(
              "Select a part to share its snapshot and add a comment.",
            ),
        },
        {
          title: "Structured content",
          open: () =>
            partGuide(
              "Orbit or zoom the model. The current view and dimensions reach the model as background state without another attachment.",
              "#camera",
            ),
        },
      ],
    },
    {
      title: "ui/message Extensions",
      items: [
        {
          title: "Send part references",
          open: () => ({
            target: "#new-part",
            text: "Select parts with +, then choose Create part to send the references in a new chat.",
          }),
        },
      ],
    },
    {
      title: "Opening Local Files",
      items: [
        ...(__LOCAL_FILESYSTEM__
          ? [
              {
                title: "Open local file",
                open: async () => {
                  if (!(await openSourceFile()))
                    return libraryGuide(
                      "Open a local CAD file with Bits & Bolts on Desktop. Source opening needs the Local plugin and local file access.",
                    );
                },
              },
            ]
          : []),
        {
          title: "Filesystem access",
          open: async () => {
            if (!(await openSourceFile()))
              return libraryGuide(
                "On Desktop, open a writable STL file with Bits & Bolts. The file entry watches the source. Rotate its geometry in chat, then use Save changes to write it back.",
              );
          },
        },
      ],
    },
    {
      title: "Composer At-Mentions",
      items: [
        {
          title: "Mention search",
          open: () =>
            libraryGuide(
              "Type @Bits & Bolts in the composer, then search for a part. Selecting a result attaches its resource reference.",
            ),
        },
      ],
    },
    {
      title: "OpenAI Form Elicitation",
      items: [
        { title: "Option descriptions", open: () => runTool("cad.pickFile") },
        { title: "Thumbnails", open: () => runTool("cad.pickFile") },
        {
          title: "Resource selection",
          items: [
            {
              title: "Single selection",
              open: () =>
                runTool("cad.pickReferences", { selection: "single" }),
            },
            {
              title: "Explicit selection",
              open: () =>
                runTool("cad.pickReferences", { selection: "explicit" }),
            },
            {
              title: "Implicit selection",
              open: () =>
                runTool("cad.pickReferences", { selection: "implicit" }),
            },
            {
              title: "Directory selection",
              open: () =>
                runTool("cad.pickReferences", {
                  selection: "explicit",
                  kind: "directory",
                }),
            },
          ],
        },
      ],
    },
  ];
  const popover = document.createElement("div");
  popover.className = "extension-guide";
  popover.setAttribute("popover", "auto");
  popover.setAttribute("role", "dialog");
  const heading = document.createElement("strong");
  const description = document.createElement("p");
  const close = document.createElement("button");
  close.className = "btn btn-ghost";
  close.textContent = "Got it";
  close.onclick = () => popover.hidePopover();
  popover.append(heading, description, close);
  document.body.append(popover);
  let highlighted: HTMLElement | undefined;
  popover.addEventListener("toggle", () => {
    if (!popover.matches(":popover-open"))
      highlighted?.classList.remove("walkthrough-target");
  });

  const render = (items: (Section | Feature)[], parent: HTMLElement) => {
    const list = document.createElement("ul");
    parent.append(list);
    for (const item of items) {
      const node = document.createElement("li");
      list.append(node);
      if ("items" in item) {
        const label = document.createElement("span");
        label.className = "walkthrough-node";
        label.textContent = item.title;
        node.append(label);
        render(item.items, node);
      } else {
        const button = document.createElement("button");
        button.className = "walkthrough-node";
        button.textContent = item.title;
        button.onclick = async () => {
          menu.open = false;
          popover.hidePopover();
          try {
            const guide = await item.open();
            if (!guide) return;
            const target = document.querySelector<HTMLElement>(guide.target);
            if (!target) return;
            target.scrollIntoView({ block: "nearest" });
            (target.closest("dialog") ?? document.body).append(popover);
            highlighted?.classList.remove("walkthrough-target");
            highlighted = target;
            target.classList.add("walkthrough-target");
            heading.textContent = item.title;
            description.textContent = guide.text;
            const rect = target.getBoundingClientRect();
            popover.style.left =
              Math.max(12, Math.min(rect.left, innerWidth - 312)) + "px";
            popover.showPopover();
            popover.style.top =
              Math.max(
                12,
                Math.min(
                  rect.bottom + 8,
                  innerHeight - popover.offsetHeight - 12,
                ),
              ) + "px";
          } catch (error) {
            fail(error);
          }
        };
        node.append(button);
      }
    }
  };
  render(features, menu.querySelector<HTMLElement>(".menu")!);
  document.addEventListener("click", (event) => {
    if (event.target instanceof Node && !menu.contains(event.target))
      menu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary")!.focus();
    }
  });
}
