import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🚀 Seeding database with massive, highly realistic dummy data...');

  const start = Date.now();

  // 1. Pre-hash passwords once to keep seeding speed ultra-fast
  console.log('🔑 Generating password hashes...');
  const salt = await bcrypt.genSalt(10);
  const adminPassword = await bcrypt.hash('adminpassword123', salt);
  const managerPassword = await bcrypt.hash('managerpassword123', salt);
  const memberPassword = await bcrypt.hash('memberpassword123', salt);

  // 2. Clear existing data in correct sequence to prevent FK constraint failures
  console.log('🧹 Clearing existing database tables...');
  await prisma.comment.deleteMany({});
  await prisma.task.deleteMany({});
  await prisma.project.deleteMany({});
  await prisma.user.deleteMany({});

  // 3. Create Users
  console.log('👥 Seeding users...');
  
  // 3 Admins
  const admins = [];
  for (let i = 1; i <= 3; i++) {
    const admin = await prisma.user.create({
      data: {
        email: `admin${i}@example.com`,
        password: adminPassword,
        role: UserRole.ADMIN,
      },
    });
    admins.push(admin);
  }

  // 5 Managers
  const managers = [];
  for (let i = 1; i <= 5; i++) {
    const manager = await prisma.user.create({
      data: {
        email: `manager${i}@example.com`,
        password: managerPassword,
        role: UserRole.MANAGER,
      },
    });
    managers.push(manager);
  }

  // 15 Members
  const members = [];
  for (let i = 1; i <= 15; i++) {
    const member = await prisma.user.create({
      data: {
        email: `member${i}@example.com`,
        password: memberPassword,
        role: UserRole.MEMBER,
      },
    });
    members.push(member);
  }

  const allUsers = [...admins, ...managers, ...members];
  console.log(`✅ Created ${allUsers.length} users successfully (3 Admins, 5 Managers, 15 Members).`);

  // 4. Create Projects
  console.log('📁 Seeding projects...');
  const projectPrefixes = [
    'Global', 'Enterprise', 'Quantum', 'Apex', 'NextGen', 
    'Alpha', 'Omni', 'Core', 'Vanguard', 'Synergy', 
    'Horizon', 'Summit', 'Infinity', 'Pinnacle', 'Starlight'
  ];

  const projectSuffixes = [
    'Analytics Hub', 'Customer Portal', 'DevOps Pipeline', 'Inventory System', 'Security Shield', 
    'API Gateway', 'Billing Services', 'Recommender Engine', 'HR Dashboard', 'Support Desk', 
    'Marketing Engine', 'Mobile Suite', 'Data Lake', 'Asset Manager', 'Compliance Tracker'
  ];

  const projects = [];
  for (let i = 0; i < 15; i++) {
    const name = `${projectPrefixes[i]} ${projectSuffixes[i]}`;
    const description = `High-priority business unit phase for our custom ${name} enterprise-grade platform. Built to optimize internal workflows, maintain strict audit compliance, and enhance operational scale.`;
    // Distribute projects evenly among the 5 managers
    const owner = managers[i % managers.length];

    const project = await prisma.project.create({
      data: {
        name,
        description,
        ownerId: owner.id,
      },
    });
    projects.push(project);
  }
  console.log(`✅ Created ${projects.length} realistic projects.`);

  // 5. Create Tasks
  console.log('📋 Seeding tasks...');
  const taskActions = [
    'Implement', 'Refactor', 'Fix bug in', 'Optimize', 'Document', 
    'Design UI for', 'Integrate', 'Deploy', 'Audit security of', 'Profile performance on'
  ];

  const taskFeatures = [
    'OAuth2 authentication flow', 'Redis cache layer', 'Elasticsearch indexing', 'Stripe checkout integration', 'PostgreSQL database indexes', 
    'PDF invoicing utility', 'WebSockets notification gateway', 'Docker swarm stack', 'Kubernetes ingress controller', 'Sentry error logging',
    'Webpack bundle sizing', 'SendGrid email templates', 'Jest integration tests', 'Swagger OpenAPI specs', 'GraphQL schema definition'
  ];

  const taskStatuses = ['DONE', 'IN_PROGRESS', 'TODO', 'OPEN'];

  const tasks = [];
  let taskCounter = 0;

  for (let i = 0; i < projects.length; i++) {
    const project = projects[i];
    
    // Generate exactly 10 tasks per project -> 150 tasks total
    for (let j = 0; j < 10; j++) {
      const actionIndex = (i + j) % taskActions.length;
      const featureIndex = (j * 3 + i) % taskFeatures.length;
      const title = `${taskActions[actionIndex]} ${taskFeatures[featureIndex]}`;
      const description = `This task involves work regarding the ${taskFeatures[featureIndex]} on the ${project.name} architecture. Ensure alignment with the project lead and review the Swagger technical documentation. Run all unit and integration tests prior to merging into main.`;
      
      const status = taskStatuses[(i * 10 + j) % taskStatuses.length];
      
      // Assignee logic: 20% chance of unassigned (null), otherwise pick a member or admin
      let assigneeId: string | null = null;
      if ((i * 10 + j) % 5 !== 0) {
        if ((i * 10 + j) % 7 === 0) {
          assigneeId = admins[i % admins.length].id;
        } else {
          assigneeId = members[(i * 10 + j) % members.length].id;
        }
      }

      const task = await prisma.task.create({
        data: {
          title,
          description,
          status,
          projectId: project.id,
          assigneeId,
        },
      });
      tasks.push(task);
      taskCounter++;
    }
  }
  console.log(`✅ Created ${taskCounter} comprehensive tasks.`);

  // 6. Create Comments
  console.log('💬 Seeding task comments...');
  const commentTemplates = [
    "Initial commit is pushed and staging build has completed. Needs code review.",
    "I've verified this on the local PostgreSQL and Redis cluster; everything works perfectly.",
    "Currently blocked by the database schema migration. Waiting for the DBA approval.",
    "Adding more comprehensive test cases to cover the tricky edge cases.",
    "Let's discuss the security and performance implications of this in the next sync meeting.",
    "Optimized the SQL query loop, successfully reduced execution latency by 35%.",
    "Found a couple of lint issues with trailing commas and missing semi-colons. All fixed.",
    "Is this task related to the billing webhook issue we saw in the production channel yesterday?",
    "We should consider setting up Redis caching for this endpoint to prevent DB overload.",
    "PR has been thoroughly approved, clean build, and successfully merged into main.",
    "Let me know if you need any assistance with testing or local docker setups.",
    "I will look into this first thing tomorrow morning and post updates.",
    "This seems to be working, but we need to check memory footprint under a heavy load.",
    "Documentation has been updated in the wiki, and Swagger specs are fully exposed.",
    "Can we verify this with the product owners before finalizing the implementation details?"
  ];

  let commentCounter = 0;
  for (let t = 0; t < tasks.length; t++) {
    const task = tasks[t];
    
    // Generate exactly 3 comments per task -> 450 comments total
    for (let c = 0; c < 3; c++) {
      const templateIndex = (t * 3 + c) % commentTemplates.length;
      const content = commentTemplates[templateIndex];
      // Distribute authors among all users (admins, managers, members)
      const author = allUsers[(t * 7 + c) % allUsers.length];

      await prisma.comment.create({
        data: {
          content,
          taskId: task.id,
          authorId: author.id,
        },
      });
      commentCounter++;
    }
  }
  console.log(`✅ Created ${commentCounter} threaded comments across tasks.`);

  const duration = ((Date.now() - start) / 1000).toFixed(2);
  console.log(`✨ Database successfully seeded in ${duration}s!`);
  console.log(`📊 Summary of Seeded Data:`);
  console.log(`   - Users:    ${allUsers.length}`);
  console.log(`   - Projects: ${projects.length}`);
  console.log(`   - Tasks:    ${tasks.length}`);
  console.log(`   - Comments: ${commentCounter}`);
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
