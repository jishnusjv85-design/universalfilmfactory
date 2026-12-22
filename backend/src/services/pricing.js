import { config } from '../config.js';
import { Setting } from '../models/index.js';
import { canPayOnline, isTestGateway } from './payments.js';

const PLAY_LAUNCH = 'play-launch';

/**
 * UCF Play has one price for every title: the pre-launch price until the launch
 * date set in Studio admin -> UCF Play, then the full price.
 */
export async function playPricing() {
  const s = await Setting.findOne({ key: PLAY_LAUNCH });
  const launchAt = s?.date || null;
  const launched = Boolean(launchAt && launchAt <= new Date());
  const { prelaunch, launched: full } = config.pricing.play;
  return { price: launched ? full : prelaunch, prelaunchPrice: prelaunch, launchPrice: full, launched, launchAt };
}

export const playPrice = async () => (await playPricing()).price;

/** launchAt: Date, or null to go back to the pre-launch price with no date set */
export async function setPlayLaunch(launchAt) {
  await Setting.findOneAndUpdate({ key: PLAY_LAUNCH }, { $set: { date: launchAt } }, { upsert: true });
  return playPricing();
}

export async function publicPricing(user) {
  const { reservation, balance, ticketsPerBooking } = config.pricing;
  const play = await playPricing();
  const payOnline = canPayOnline(user);
  return {
    reservation,
    balance,
    ticketsPerBooking,
    play,
    content: { short: play.price, film: play.price, series: play.price },
    whatsapp: config.whatsappNumber,
    payOnline, // false = the site falls back to paying on WhatsApp
    testPayments: payOnline && isTestGateway(),
  };
}
