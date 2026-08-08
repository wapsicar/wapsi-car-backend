const fs = require("fs");
const path = require("path");

const sourceRoot = path.resolve(__dirname, "../../src");

const collectJavaScript = (directory, result = []) => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) collectJavaScript(target, result);
    else if (entry.name.endsWith(".js")) result.push(target);
  }
  return result;
};

test("all non-worker source modules load without initialization errors", () => {
  const files = collectJavaScript(sourceRoot).filter(
    (file) => !file.includes(`${path.sep}workers${path.sep}`)
  );
  const failures = [];

  for (const file of files) {
    try {
      require(file);
    } catch (error) {
      failures.push(`${path.relative(sourceRoot, file)}: ${error.message}`);
    }
  }

  expect(failures).toEqual([]);
});
