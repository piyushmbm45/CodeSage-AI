const vscode = require('vscode');
const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Prompts the user to enter their Gemini API Key and saves it in SecretStorage.
 */
async function setApiKey(context) {
  const key = await vscode.window.showInputBox({
    prompt: 'Enter your Gemini API Key',
    password: true,
    ignoreFocusOut: true,
    placeHolder: 'AIzaSy...',
  });
  if (key) {
    await context.secrets.store('geminiApiKey', key);
    vscode.window.showInformationMessage('Gemini API Key saved securely.');
    return key;
  }
}

/**
 * Retrieves API Key from SecretStorage.
 */
async function getApiKey(context) {
  return context.secrets.get('geminiApiKey');
}

function activate(context) {
  // Command to save/update API key
  context.subscriptions.push(
    vscode.commands.registerCommand('codesage-ai.setApiKey', async () => {
      await setApiKey(context);
    })
  );

  // Main AI Chat Command
  let disposable = vscode.commands.registerCommand(
    'codesage-ai.helloWorld',
    async function () {
      let apiKey = await getApiKey(context);

      // Prompt for API key if missing
      if (!apiKey) {
        const setNow = await vscode.window.showInformationMessage(
          'API key not set. Set your Gemini API Key to use CodeSage AI.',
          'Set Now'
        );
        if (setNow === 'Set Now') {
          apiKey = await setApiKey(context);
        }
        if (!apiKey) return;
      }

      // Create Webview Panel
      const panel = vscode.window.createWebviewPanel(
        'aiChat',
        'CodeSage AI 💬',
        vscode.ViewColumn.Beside,
        {
          enableScripts: true,
          retainContextWhenHidden: true,
        }
      );

      panel.webview.html = getWebviewContent();

      panel.webview.onDidReceiveMessage(async (message) => {
        if (message.command === 'askAI') {
          const response = await getGeminiResponse(message.text, apiKey);
          panel.webview.postMessage({ command: 'aiResponse', text: response });
        }
      });
    }
  );

  context.subscriptions.push(disposable);
}

/**
 * Gets an AI response using Gemini API
 */
async function getGeminiResponse(prompt, apiKey) {
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const result = await model.generateContent(prompt);
    return result.response.text() || 'No response.';
  } catch (err) {
    console.error('Gemini Error:', err);
    return `⚠️ Error: ${err.message}`;
  }
}

function getWebviewContent() {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: sans-serif; padding: 10px; background: #1e1e1e; color: #ddd; }
        #chat { height: 400px; overflow-y: auto; border: 1px solid #444; padding: 10px; background: #252526; }
        .msg { margin: 5px 0; }
        .user { color: #4fc3f7; }
        .ai { color: #9ccc65; }
        #input { width: 100%; padding: 8px; margin-top: 8px; background: #333; color: #fff; border: 1px solid #555; }
      </style>
    </head>
    <body>
      <h3>💬 CodeSage AI</h3>
      <div id="chat"></div>
      <input id="input" type="text" placeholder="Ask CodeSage AI anything..." />
      <script>
        const vscode = acquireVsCodeApi();
        const chat = document.getElementById('chat');
        const input = document.getElementById('input');

        input.addEventListener('keydown', e => {
          if (e.key === 'Enter' && input.value.trim()) {
            const text = input.value.trim();
            chat.innerHTML += '<div class="msg user">🧑: ' + text + '</div>';
            vscode.postMessage({ command: 'askAI', text });
            input.value = '';
          }
        });

        window.addEventListener('message', event => {
          const { command, text } = event.data;
          if (command === 'aiResponse') {
            chat.innerHTML += '<div class="msg ai">🤖: ' + text + '</div>';
            chat.scrollTop = chat.scrollHeight;
          }
        });
      </script>
    </body>
    </html>
  `;
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
};
