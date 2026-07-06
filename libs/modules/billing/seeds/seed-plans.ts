import mongoose from 'mongoose';
import { readFileSync } from 'fs';
import { load as yamlLoad } from 'js-yaml';
import Stripe from 'stripe';
import { PlanSchema } from '@/libs/schemas/plan.schema';
import { PlanType } from '@/libs/common/enums/plan-type.enum';

interface YamlConfig {
  database: { mongo_url: string };
  stripe: { secret_key: string };
  billing: {
    plans: {
      essentials: { name: string; price: number; max_phone_numbers: number; max_users: number };
      standard: { name: string; price: number; max_phone_numbers: number; max_users: number };
    };
  };
}

interface SeedPlan {
  name: string;
  slug: string;
  price: number;
  maxPhoneNumbers: number;
  maxUsers: number;
}

async function ensureStripePrice(
  stripe: Stripe,
  plan: SeedPlan,
): Promise<string> {
  const searchQuery = `metadata['slug']:'${plan.slug}'`;
  const existingProducts = await stripe.products.search({ query: searchQuery });

  let product: Stripe.Product;
  if (existingProducts.data.length > 0) {
    product = existingProducts.data[0];
    console.log(`Stripe product exists: ${product.id} (${plan.slug})`);
  } else {
    product = await stripe.products.create({
      name: plan.name,
      metadata: { slug: plan.slug },
    });
    console.log(`Stripe product created: ${product.id} (${plan.slug})`);
  }

  const unitAmount = Math.round(plan.price * 100);
  const prices = await stripe.prices.list({
    product: product.id,
    active: true,
    limit: 100,
  });

  const existingPrice = prices.data.find(
    (p) =>
      p.unit_amount === unitAmount &&
      p.currency === 'usd' &&
      p.recurring?.interval === 'month',
  );

  if (existingPrice) {
    console.log(`Stripe price exists: ${existingPrice.id} ($${plan.price}/mo)`);
    return existingPrice.id;
  }

  const newPrice = await stripe.prices.create({
    product: product.id,
    unit_amount: unitAmount,
    currency: 'usd',
    recurring: { interval: 'month' },
  });
  console.log(`Stripe price created: ${newPrice.id} ($${plan.price}/mo)`);
  return newPrice.id;
}

async function seedPlans() {
  const file = readFileSync('config/default.yml', 'utf8');
  const config = yamlLoad(file) as YamlConfig;
  const mongoUrl = config.database.mongo_url;
  const stripeKey = config.stripe.secret_key;

  const stripe = new Stripe(stripeKey, { apiVersion: '2026-03-25.dahlia' });

  console.log('Connecting to MongoDB...');
  await mongoose.connect(mongoUrl);
  console.log('Connected');

  const PlanModel = mongoose.model('Plan', PlanSchema, 'plans');

  const plans: SeedPlan[] = [
    {
      name: config.billing.plans.essentials.name,
      slug: 'essentials',
      price: config.billing.plans.essentials.price,
      maxPhoneNumbers: config.billing.plans.essentials.max_phone_numbers,
      maxUsers: config.billing.plans.essentials.max_users,
    },
    {
      name: config.billing.plans.standard.name,
      slug: 'standard',
      price: config.billing.plans.standard.price,
      maxPhoneNumbers: config.billing.plans.standard.max_phone_numbers,
      maxUsers: config.billing.plans.standard.max_users,
    },
  ];

  for (const plan of plans) {
    const stripePriceId = await ensureStripePrice(stripe, plan);

    await PlanModel.findOneAndUpdate(
      { slug: plan.slug },
      {
        $set: {
          name: plan.name,
          slug: plan.slug,
          type: PlanType.STANDARD,
          price: mongoose.Types.Decimal128.fromString(plan.price.toString()),
          maxPhoneNumbers: plan.maxPhoneNumbers,
          maxUsers: plan.maxUsers,
          isActive: true,
          stripePriceId,
        },
      },
      { upsert: true, new: true },
    );

    console.log(`Seeded plan: ${plan.name} -> ${stripePriceId}`);
  }

  console.log('\nPlans seeded successfully');
  await mongoose.disconnect();
}

seedPlans().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
