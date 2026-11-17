var openhabStarted = false;
var zone_apis_dir = "/home/yf/git/zone-apis";

rules.JSRule({
    name: "Start zone-apis on OH startup",
    triggers: [triggers.SystemStartlevelTrigger(100)],
    execute: () => {
      openhabStarted = true;

      killZoneApis();
      startZoneApis();
  }
});

rules.JSRule({
    name: "Restart zone-apis if not running",
    triggers: [triggers.GenericCronTrigger('0 */5 * * * ?')],
    execute: () => {
    if (openhabStarted) {
        startZoneApis();
    } else {
        console.info("OH not yet fully started.")
    }
  }
});

function killZoneApis() {
    actions.Exec.executeCommandLine(zone_apis_dir + "/slay.sh");
}

function startZoneApis() {
    if ( isZoneApisRunning() ) {
        // console.info("zone-apis is already running.");
    } else {
        actions.Exec.executeCommandLine(zone_apis_dir + "/start.sh");
        console.info("Started zone-apis.");
    }
}

function isZoneApisRunning() {
    const ProcessBuilder = Java.type("java.lang.ProcessBuilder");
    const process = new ProcessBuilder(zone_apis_dir + "/is-running.sh").start();
    const exitCode = process.waitFor(); // 0 = true (running), 1 = false (not running)
    return exitCode === 0;
}
