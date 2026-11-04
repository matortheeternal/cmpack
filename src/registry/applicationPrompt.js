import readline from 'node:readline';

const fields = [
    {
        option: 'name',
        property: 'displayName',
        prompt: 'Display name: ',
        valid: value => value.length >= 1 && value.length <= 120,
        error: 'Enter a display name of 1–120 characters.'
    },
    {
        option: 'email',
        property: 'email',
        prompt: 'Contact email (optional): ',
        valid: value =>
            value === ''
            || (value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)),
        error: 'Enter a valid contact email, or leave it blank.'
    },
    {
        option: 'description',
        property: 'description',
        prompt: 'Describe the extensions you intend to publish: ',
        valid: value => value.length >= 1 && value.length <= 2000,
        error: 'Enter a description of 1–2000 characters.'
    }
];

class ApplicationPrompt {
    constructor() {
        this.terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
        this.answers = this.terminal[Symbol.asyncIterator]();
    }

    async ask(prompt) {
        process.stdout.write(prompt);
        const answer = await this.answers.next();
        if (answer.done)
            throw new Error('Request cancelled. No application was submitted.');
        return answer.value.trim();
    }

    async readField(field, options) {
        const supplied = options[field.option];
        if (supplied !== undefined) {
            const value = supplied.trim();
            if (!field.valid(value)) throw new Error(field.error);
            return value;
        }
        while (true) {
            const value = await this.ask(field.prompt);
            if (field.valid(value)) return value;
            console.log(field.error);
        }
    }

    async collect(options) {
        const details = {};
        for (const field of fields) {
            const value = await this.readField(field, options);
            if (value) details[field.property] = value;
        }
        return details;
    }

    async confirm(details) {
        console.log('\nApplication details:');
        console.log(`Name: ${details.displayName}`);
        console.log(`Email: ${details.email ?? '(not provided)'}`);
        console.log(`Description: ${details.description}`);
        while (true) {
            const answer = (await this.ask('Are these details correct? (yes/no): '))
                .toLowerCase();
            if (['y', 'yes'].includes(answer)) return true;
            if (['n', 'no'].includes(answer)) return false;
            console.log('Enter yes or no.');
        }
    }

    async run(options) {
        while (true) {
            const details = await this.collect(options);
            if (await this.confirm(details)) return details;
            console.log('Please enter your application details again.');
            options = {};
        }
    }
}

export default async function applicationPrompt(options) {
    const prompt = new ApplicationPrompt();
    try {
        return await prompt.run(options);
    } finally {
        prompt.terminal.close();
    }
}
