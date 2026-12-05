var openhabStarted = false;
var lastStartedAt = 0;
const zone_apis_dir = "/home/yf/git/zone-apis";

const StartLevelService = osgi.getService("org.openhab.core.service.StartLevelService");
const ProcessBuilder = Java.type("java.lang.ProcessBuilder");
const Redirect = Java.type("java.lang.ProcessBuilder$Redirect");
const TimeUnit = Java.type("java.util.concurrent.TimeUnit");

const BEACON_PERIOD_IN_MINUTES = 2;
const BEACON_TIMEOUT_MS = (BEACON_PERIOD_IN_MINUTES + 1.5) * 60 * 1000; // 3.5 min (2 min period + 1.5 min grace)
const STARTUP_GRACE_MS = (BEACON_PERIOD_IN_MINUTES + 1) * 60 * 1000;    // 3 min to cover boot + first 2 min cycle

rules.JSRule({
    name: "Monitor and restart zone-apis",
    triggers: [triggers.GenericCronTrigger("0 */2 * * * ?")],
    execute: () => {
        if (!openhabStarted) {
            slayAndStartZoneApis();
            return;
        }

        if (!isZoneApisRunning()) {
            console.log("zone-apis: process not running; starting...");
            startZoneApis();
            return;
        }

        // Wait past boot + first 2-minute beacon cycle before evaluating the timestamp
        if (Date.now() - lastStartedAt < STARTUP_GRACE_MS) {
            return;
        }

        const item = items.getItem("Out_ZoneApis_Beacon_Timestamp");
        if (item.isUninitialized) {
            console.log("zone-apis: no beacon received since startup; restarting...");
            slayAndStartZoneApis();
            return;
        }

        const lastBeaconMs = time.toInstant(item).toEpochMilli();
        if (Date.now() - lastBeaconMs > BEACON_TIMEOUT_MS) {
            console.log("zone-apis: stale beacon; restarting...");
            slayAndStartZoneApis();
        }
    }
});

function slayAndStartZoneApis() {
    if (isThingsInitialized()) {
        if (killZoneApis()) {
            console.log("zone-apis: killed existing instance.");
        }
        startZoneApis();
        openhabStarted = true;
    } else {
        console.log("zone-apis: OH not yet started.");
    }
}

function isThingsInitialized() {
    // Use start level 70 because market add-ons awaiting manual reinstall can hold OH at 70.
    return StartLevelService && StartLevelService.getStartLevel() >= 70;
}

function killZoneApis() {
    return runCommand("slay.sh", true);
}

function startZoneApis() {
    const started = runCommand("start.sh", false);
    lastStartedAt = Date.now();
    console.info("zone-apis: started");
    return started;
}

function isZoneApisRunning() {
    return runCommand("is-running.sh", true);
}

function runCommand(cmd, waitForResult) {
    const pb = new ProcessBuilder(zone_apis_dir + "/" + cmd);
    pb.redirectOutput(Redirect.DISCARD);
    pb.redirectError(Redirect.DISCARD);

    const process = pb.start();
    if (waitForResult) {
        const finished = process.waitFor(10, TimeUnit.SECONDS);
        if (!finished) {
            process.destroyForcibly();
            console.warn("zone-apis: command timed out: " + cmd);
            return false;
        }
        return process.exitValue() === 0;
    }
    return true;
}

slayAndStartZoneApis();
