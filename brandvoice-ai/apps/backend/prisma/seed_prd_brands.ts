import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Mailchimp and Stripe PRD brands into database...');

  const orgs = await prisma.organization.findMany();
  if (orgs.length === 0) {
    console.log('No organizations found. Skipping.');
    return;
  }

  for (const org of orgs) {
    console.log(`Configuring brands for organization: ${org.name} (${org.id})`);

    // ── 1. Mailchimp ───────────────────────────────────────────────────────────
    let mailchimp = await prisma.brand.findFirst({
      where: { organizationId: org.id, name: 'Mailchimp' },
    });

    if (!mailchimp) {
      mailchimp = await prisma.brand.create({
        data: {
          name: 'Mailchimp',
          websiteUrl: 'https://mailchimp.com',
          industry: 'Marketing & Email Automation',
          description: 'All-in-one marketing platform for growing businesses. Empowers entrepreneurs to spark meaningful customer connections through playful, human-centered marketing.',
          targetAudience: 'Small business owners, entrepreneurs, marketers, and creative founders.',
          productsServices: 'Email Campaigns, Marketing Automations, Audience CRM, Landing Pages, Analytics',
          organizationId: org.id,
        },
      });
      console.log(`Created brand: Mailchimp (${mailchimp.id})`);
    }

    await prisma.brandGuideline.deleteMany({ where: { brandId: mailchimp.id } });
    await prisma.brandGuideline.create({
      data: {
        brandId: mailchimp.id,
        identity: 'Mailchimp is the champion of growing businesses—making marketing fun, accessible, and delightfully human.',
        mission: 'Empower small businesses to grow on their terms with tools that spark genuine connection.',
        values: 'Humility, creativity, warmth, playfulness, and customer empowerment.',
        personality: 'Playful, friendly, encouraging, witty, and approachable.',
        toneOfVoice: 'Playful, conversational, and warm. Speaks human to human with encouraging empathy.',
        writingPrinciples: 'Speak like a real person. Keep sentences punchy (under 20 words). Celebrate milestones with warmth. Avoid corporate jargon.',
        preferredVocabulary: ['customers', 'audience', 'growing businesses', 'delight', 'spark', 'connections', 'grow'],
        prohibitedVocabulary: ['users', 'cheap', 'complex', 'leverage', 'synergy', 'paradigm'],
        isApproved: true,
      },
    });

    await prisma.brandPreference.upsert({
      where: { brandId: mailchimp.id },
      update: {},
      create: {
        brandId: mailchimp.id,
        professional: 45,
        friendly: 95,
        innovative: 70,
        simple: 85,
        persuasive: 75,
        emotional: 80,
      },
    });

    // Seed Mailchimp Approved Memories
    const mcMemories = [
      {
        content: "Rule: Always refer to small businesses as 'customers' or 'growing businesses', never 'users'. Speak with encouraging warmth.",
        type: 'rule',
      },
      {
        content: "Approved Email Pattern: 'Hello, growing businesses! Turn everyday interactions into lasting connections with our joyful automated sequences.'",
        type: 'approved',
      },
      {
        content: "Approved Social Copy: 'Say hello to smarter marketing! Delighting your audience has never been easier.'",
        type: 'approved',
      },
    ];

    for (const mem of mcMemories) {
      const exists = await prisma.memoryRecord.findFirst({
        where: { brandId: mailchimp.id, content: mem.content },
      });
      if (!exists) {
        await prisma.memoryRecord.create({
          data: {
            brandId: mailchimp.id,
            content: mem.content,
            type: mem.type,
            isActive: true,
          },
        });
      }
    }

    // ── 2. Stripe ─────────────────────────────────────────────────────────────
    let stripe = await prisma.brand.findFirst({
      where: { organizationId: org.id, name: 'Stripe' },
    });

    if (!stripe) {
      stripe = await prisma.brand.create({
        data: {
          name: 'Stripe',
          websiteUrl: 'https://stripe.com',
          industry: 'Financial Infrastructure & Payments',
          description: 'Financial infrastructure for the internet. Millions of companies—from ambitious startups to global enterprises—use Stripe software and APIs to accept payments, send payouts, and manage their businesses online.',
          targetAudience: 'Software engineers, technical founders, CTOs, CFOs, and global product teams.',
          productsServices: 'Payments API, Billing Engine, Connect Marketplace, Terminal, Corporate Card, Atlas',
          organizationId: org.id,
        },
      });
      console.log(`Created brand: Stripe (${stripe.id})`);
    }

    await prisma.brandGuideline.deleteMany({ where: { brandId: stripe.id } });
    await prisma.brandGuideline.create({
      data: {
        brandId: stripe.id,
        identity: 'Stripe is the economic infrastructure provider for the internet, engineered with uncompromising rigor and technical elegance.',
        mission: 'Increase the GDP of the internet by building reliable, programmable financial primitives.',
        values: 'Operational excellence, developer empathy, rigorous precision, and continuous innovation.',
        personality: 'Precise, calm, authoritative, developer-centric, and elegant.',
        toneOfVoice: 'Calm, precise, analytical, and authoritative. Economical prose with zero fluff.',
        writingPrinciples: 'Prioritize precision over hype. Highlight programmatic primitives and uptime. Never call integrations easy or simple—use streamlined.',
        preferredVocabulary: ['infrastructure', 'scale', 'primitives', 'programmatic', 'developers', 'reliability', 'global'],
        prohibitedVocabulary: ['easy', 'simple', 'just', 'cheap', 'disrupt', 'supercharge', 'revolutionary', 'magic'],
        isApproved: true,
      },
    });

    await prisma.brandPreference.upsert({
      where: { brandId: stripe.id },
      update: {},
      create: {
        brandId: stripe.id,
        professional: 95,
        friendly: 40,
        innovative: 90,
        simple: 60,
        persuasive: 65,
        emotional: 20,
      },
    });

    // Seed Stripe Approved Memories
    const stripeMemories = [
      {
        content: "Rule: Technical precision over marketing hyperbole. Never use 'easy' or 'simple'; emphasize 'programmable primitives' and 'streamlined integration'.",
        type: 'rule',
      },
      {
        content: "Approved Product Headline: 'Financial infrastructure engineered for global scale. Build scalable payment flows with unified APIs.'",
        type: 'approved',
      },
      {
        content: "Approved Technical Description: 'Millions of companies build on Stripe's resilient financial primitives to process global commerce with 99.999% uptime.'",
        type: 'approved',
      },
    ];

    for (const mem of stripeMemories) {
      const exists = await prisma.memoryRecord.findFirst({
        where: { brandId: stripe.id, content: mem.content },
      });
      if (!exists) {
        await prisma.memoryRecord.create({
          data: {
            brandId: stripe.id,
            content: mem.content,
            type: mem.type,
            isActive: true,
          },
        });
      }
    }
  }

  console.log('✅ Successfully seeded Mailchimp and Stripe brands, guidelines, and memory records!');
}

main()
  .catch((e) => {
    console.error('Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
