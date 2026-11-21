var openhabStarted = false;
var zone_apis_dir = "/home/yf/git/zone-apis";

const StartLevelService = osgi.getService("org.openhab.core.service.StartLevelService");

// Inline code running on start-up at the bottom.

rules.JSRule({
    name: "Restart zone-apis if not running",
    triggers: [triggers.GenericCronTrigger('0 */5 * * * ?')],
    execute: () => {
        if ( ! openhabStarted ) {
            slayAndStartZoneApis();
        } else {
            startZoneApis();
        } 
  }
});

function slayAndStartZoneApis() {
    if ( isThingsInitialized() ) {
        openhabStarted = true;
        console.log("Starting zone-apis for the first time.");

        if ( killZoneApis() ) {
			console.log("Killed existing instance of zone-apis.");	
		}

        startZoneApis();
    } else {
        console.log("OH not yet started.");
    }
}

function isThingsInitialized() {
    // Use start level 70 because sometimes after upgrading OH, some market add-on might require manual re-install.
    // In which case the start level will never go beyong 70.
    return StartLevelService && StartLevelService.getStartLevel() >= 70;
}

function killZoneApis() {
    return runCommand("slay.sh", false);
}

function startZoneApis() {
    if ( isZoneApisRunning() ) {
        console.debug("zone-apis is already running.");
    } else {
        var retValue = runCommand("start.sh", false);
        console.info("Started zone-apis.");

        return retValue;
    }
}

function isZoneApisRunning() {
    return runCommand("is-running.sh", true);
}

/**
 * Run a command and return the status of the command. Note that if the command does not return a status, this 
 * function will hang. Use the waitForResult parameter to control that. If set to false, the function will 
 * always return true.
 */
function runCommand(cmd, waitForResult) {
    const ProcessBuilder = Java.type("java.lang.ProcessBuilder");
    const process = new ProcessBuilder(zone_apis_dir + "/" + cmd).start();

    if (waitForResult) {
        const exitCode = process.waitFor(); // 0 = true (running), 1 = false (not running)
        return exitCode === 0;
    }
    else {
        return true;
    }
}

/**
 * Not using the triggers.SystemStartlevelTrigger(80) because by the time GraalJS started up (in parallel with
 * other OH components), OH is already started and thus the rule might miss the start level event.
 */
slayAndStartZoneApis();
