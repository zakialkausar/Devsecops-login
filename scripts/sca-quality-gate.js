const fs = require("fs");

function loadAudit(path) {
    if (!fs.existsSync(path)) {
        throw new Error(`Laporan tidak ditemukan: ${path}`);
    }

    const content = fs.readFileSync(path, "utf8").replace(/^\uFEFF/, "");
    const report = JSON.parse(content);

    if (!report.metadata || !report.metadata.vulnerabilities) {
        throw new Error(`Struktur laporan tidak valid: ${path}`);
    }

    return report.metadata.vulnerabilities;
}

try {
    const fullPath = process.argv[2] || "reports/sca/npm-audit-jenkins.json";
    const productionPath = process.argv[3] || "reports/sca/npm-audit-production-jenkins.json";

    const full = loadAudit(fullPath);
    const production = loadAudit(productionPath);

    console.log("=== SCA QUALITY GATE ===");
    console.log("Full dependency audit:");
    console.log(`  Critical : ${full.critical ?? 0}`);
    console.log(`  High     : ${full.high ?? 0}`);
    console.log(`  Moderate : ${full.moderate ?? 0}`);
    console.log(`  Low      : ${full.low ?? 0}`);

    console.log("Production dependency audit:");
    console.log(`  Critical : ${production.critical ?? 0}`);
    console.log(`  High     : ${production.high ?? 0}`);
    console.log(`  Moderate : ${production.moderate ?? 0}`);
    console.log(`  Low      : ${production.low ?? 0}`);

    const failures = [];

    if ((full.critical ?? 0) > 0) {
        failures.push("Ditemukan kerentanan CRITICAL pada seluruh dependensi.");
    }

    if ((production.critical ?? 0) > 0) {
        failures.push("Ditemukan kerentanan CRITICAL pada dependensi produksi.");
    }

    if ((production.high ?? 0) > 0) {
        failures.push("Ditemukan kerentanan HIGH pada dependensi produksi tanpa pengecualian resmi.");
    }

    if (failures.length > 0) {
        console.error("\nQUALITY GATE: FAILED");
        failures.forEach(message => console.error(`- ${message}`));
        process.exit(1);
    }

    console.log("\nQUALITY GATE: PASSED");
} catch (error) {
    console.error(`SCA QUALITY GATE ERROR: ${error.message}`);
    process.exit(1);
}