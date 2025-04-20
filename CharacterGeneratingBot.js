import { createRequire } from 'module'
import axios from 'axios'
const require = createRequire(import.meta.url)
const TelegramBot = require('node-telegram-bot-api')
const dotenv = require('dotenv')

const userMessageTime = new Map()

dotenv.config()
const token = process.env.TELEGRAM_BOT_TOKEN
const bot = new TelegramBot(token, { polling: true })
let lastMessageTime = 0
async function createPrediction (text) {
  // const response = await axios.post(
  //   'https://api.replicate.com/v1/models/black-forest-labs/flux-1.1-pro-ultra/predictions',
  //   {
  //     // Pinned to a specific version of Stable Diffusion
  //     // See https://replicate.com/stability-ai/stable-diffussion/versions
  //     // version:
  //     //   '9c77a3c2f884193fcee4d89645f02a0b9def9434f9e03cb98460456b831c8772', //stable-diffussion
  //     input: { 
  //              prompt: text,
  //            }
  //   },
  //   {
  //     headers: {
  //       Authorization: `Token ${process.env.REPLICATE_API_TOKEN}`,
  //       'Content-Type': 'application/json'
  //     }
  //   }
  // )

  const response = await axios.post(
    'https://api.replicate.com/v1/predictions',
    {
      // Pinned to a specific version of Stable Diffusion
      // See https://replicate.com/stability-ai/stable-diffussion/versions
      version:
        'e90b0b680b1dca1bab496f163fdfc7cff174f7cd18d094bf57664f1891f2e857', //stable-diffussion
      input: { 
              prompt: "a photo of drinking coffee",
              subject: "https://replicate.delivery/pbxt/L0zsfzDksPzHycenLUETwGDRdWDq0GCZLz0Smp51OSRylXkN/Screenshot%202024-05-31%20at%2014.44.15.png",
              output_format: "webp",
              output_quality: 80,
              negative_prompt: "",
              randomise_poses: true,
              number_of_outputs: 1,
              number_of_images_per_pose: 1
            }
    },
    {
      headers: {
        Authorization: `Token ${process.env.REPLICATE_API_TOKEN}`,
        'Content-Type': 'application/json'
      }
    }
  )

  const prediction = response.data
  return prediction
}

async function getPredictionStatus (id) {
  const response = await axios.get(
    'https://api.replicate.com/v1/predictions/' + id,
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Token ${process.env.REPLICATE_API_TOKEN}`
      }
    }
  )

  const prediction = response.data
  console.log(response)
  return prediction
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

const pending = async (sentMessage, chatId, username) => {
  let index = 59
  while (index > 0) {
    index--
    await sleep(1000)
    bot.editMessageText(
      '@' +
        username +
        " You're in cooldown mode please wait " +
        index +
        ' seconds.',
      {
        chat_id: chatId,
        message_id: sentMessage.message_id
      }
    )
  }
}

bot.onText(/\/imagine (.+)/, async (msg, match) => {
  const chatId = msg.chat.id
  const username = msg.from.username
  const now = Date.now()

  if (userMessageTime.has(chatId)) {
    lastMessageTime = userMessageTime.get(chatId)
    const timeDifference = now - lastMessageTime
    lastMessageTime = now

    if (timeDifference < 15 * 1000) {
      bot
        .sendMessage(
          chatId,
          '@' +
            username +
            " You're in cooldown mode please wait 14 seconds."
        )
        .then(sentMessage => {
          pending(sentMessage, chatId, username)
        })
      return
    }
  }

  // Update the last message time for this user
  userMessageTime.set(chatId, now)
  bot.sendMessage(
    chatId, "Generating Image for @" + username
  )
  //"Generating Image for @" + username
  //"I hope to discuss in telegram with you. My telegram id is GloryDream413."
  // const image = await generateImage(match[1]);
  const prediction = await createPrediction(match[1])
  let response = null
  let nCount = 0;
  while (prediction.status !== 'succeeded' && prediction.status !== 'failed') {
    await sleep(1000);
    nCount++;
    if(nCount >= 60)
    {
      break;
    }
    response = await getPredictionStatus(prediction.id)
    if (response.err || response.output) {
      break
    }
  }

  if (response.output) {
    console.log("glory", response.output);
    bot.sendPhoto(chatId, response.output, {
      caption: 'Generated for @' + username + ': ' + match[1],
      reply_to_message_id: msg.message_id
    })
    console.log('Generated for @' + username)
  } else {
    bot.sendMessage(chatId, 'Sorry. could you again please.');
  }
})

if(bot.isPolling()) {
  await bot.stopPolling();
}
await bot.startPolling();