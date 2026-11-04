import applicationPrompt from '../../src/registry/applicationPrompt.js';

try {
    const details = await applicationPrompt(JSON.parse(process.argv[2]));
    console.log('RESULT:' + JSON.stringify(details));
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
