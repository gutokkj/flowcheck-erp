module.exports = {
  packagerConfig: {
    name: "FlowCheck",
    executableName: "FlowCheck",
    appBundleId: "local.flowcheck.desktop",
    asar: true,
    prune: false,
    ignore: (entry) => {
      const path = entry.replaceAll("\\", "/");
      return (
        Boolean(path) &&
        ![
          "/",
          "/package.json",
          "/apps",
          "/apps/web",
          "/apps/web/dist",
          "/dist",
        ].includes(path) &&
        !path.startsWith("/dist/") &&
        !path.startsWith("/apps/web/dist/")
      );
    },
  },
  makers: [
    {
      name: "@electron-forge/maker-squirrel",
      config: {
        name: "FlowCheck",
        authors: "FlowCheck Development",
        description: "Gestão local de processos empresariais",
        setupExe: "Setup.exe",
      },
    },
  ],
};
