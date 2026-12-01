
(() => {
  const avatar = document.getElementById("ai-avatar");
  const panel = document.getElementById("ai-panel");
  const close = document.getElementById("ai-close");
  const input = document.getElementById("ai-input");
  const send = document.getElementById("ai-send");
  const messageBox = document.getElementById("ai-messages");

  let chatHistory = [];
  let busy = false;

  avatar.onclick = () => {
    panel.hidden = !panel.hidden;
  };

  close.onclick = () => {
    panel.hidden = true;
  };

  function addMessage(text, role) {
    const div = document.createElement("div");
    div.className = "ai-bubble " + role;
    div.textContent = text;
    messageBox.appendChild(div);
    messageBox.scrollTop = messageBox.scrollHeight;
    return div;
  }

  async function sendMessage(question) {
    question = question.trim();

    if (!question || busy) return;

    busy = true;
    send.disabled = true;

    addMessage(question, "user");
    input.value = "";

    const loading = addMessage(
      "正在翻阅诗卷……",
      "assistant"
    );

    const messages = [
      ...chatHistory.slice(-10),
      { role: "user", content: question }
    ];

    try {
      if (!window.poetryAIClient) {
        throw new Error("尚未连接账户系统");
      }

      const { data, error } =
        await window.poetryAIClient.functions.invoke(
          "poetry-ai",
          {
            body: {
              messages: messages,
              poem: window.currentPoemForAI || ""
            }
          }
        );

      if (error || !data?.reply) {
        throw new Error("调用失败");
      }

      loading.textContent = data.reply;

      chatHistory = [
        ...messages,
        {
          role: "assistant",
          content: data.reply
        }
      ].slice(-12);

    } catch (error) {
      loading.textContent =
        "暂时无法回答，请检查登录状态与AI服务配置。";
      console.error(error);
    } finally {
      busy = false;
      send.disabled = false;
      messageBox.scrollTop = messageBox.scrollHeight;
    }
  }

  send.onclick = () => {
    sendMessage(input.value);
  };

  input.addEventListener("keydown", event => {
    if (event.key === "Enter" &&
        !event.shiftKey &&
        !event.isComposing) {
      event.preventDefault();
      sendMessage(input.value);
    }
  });

  document.querySelectorAll(
    ".ai-shortcuts button"
  ).forEach(button => {
    button.onclick = () => {
      sendMessage(button.dataset.question);
    };
  });
})();
