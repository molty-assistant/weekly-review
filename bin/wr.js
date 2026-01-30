#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const os = require('os');

// Default memory directories to scan
const DEFAULT_MEMORY_DIRS = [
  path.join(os.homedir(), '.openclaw', 'workspace', 'memory'),
  path.join(os.homedir(), 'memory'),
  path.join(process.cwd(), 'memory'),
];

// Get memory dir from env or find first existing default
function getMemoryDir() {
  if (process.env.MEMORY_DIR) {
    return process.env.MEMORY_DIR;
  }
  for (const dir of DEFAULT_MEMORY_DIRS) {
    if (fs.existsSync(dir)) {
      return dir;
    }
  }
  return null;
}

// Parse date from filename (YYYY-MM-DD.md)
function parseFilenameDate(filename) {
  const match = filename.match(/^(\d{4}-\d{2}-\d{2})\.md$/);
  return match ? new Date(match[1]) : null;
}

// Get files in date range
function getFilesInRange(memoryDir, startDate, endDate) {
  if (!fs.existsSync(memoryDir)) {
    return [];
  }
  
  const files = fs.readdirSync(memoryDir);
  const dateFiles = [];
  
  for (const file of files) {
    const fileDate = parseFilenameDate(file);
    if (fileDate && fileDate >= startDate && fileDate <= endDate) {
      dateFiles.push({
        path: path.join(memoryDir, file),
        date: fileDate,
        filename: file,
      });
    }
  }
  
  // Sort by date
  dateFiles.sort((a, b) => a.date - b.date);
  return dateFiles;
}

// Get week boundaries
function getWeekBounds(weeksAgo = 0) {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  
  const monday = new Date(now);
  monday.setDate(now.getDate() - daysToMonday - (weeksAgo * 7));
  monday.setHours(0, 0, 0, 0);
  
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  
  return { monday, sunday };
}

// Extract key items from markdown content
function extractItems(content) {
  const lines = content.split('\n');
  const items = {
    headings: [],
    bullets: [],
    done: [],
    links: [],
  };
  
  for (const line of lines) {
    const trimmed = line.trim();
    
    // Headings (##, ###)
    if (trimmed.startsWith('## ') || trimmed.startsWith('### ')) {
      items.headings.push(trimmed.replace(/^#+\s*/, ''));
    }
    
    // Bullet points
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const text = trimmed.replace(/^[-*]\s*/, '');
      items.bullets.push(text);
      
      // Check for completion markers
      if (text.toLowerCase().includes('✓') || 
          text.toLowerCase().includes('[x]') ||
          text.toLowerCase().includes('done') ||
          text.toLowerCase().includes('shipped') ||
          text.toLowerCase().includes('completed') ||
          text.toLowerCase().includes('finished')) {
        items.done.push(text);
      }
    }
    
    // Links
    const linkMatch = trimmed.match(/\[([^\]]+)\]\(([^)]+)\)/g);
    if (linkMatch) {
      items.links.push(...linkMatch);
    }
    
    // URLs
    const urlMatch = trimmed.match(/https?:\/\/[^\s)]+/g);
    if (urlMatch) {
      items.links.push(...urlMatch);
    }
  }
  
  // Dedupe links
  items.links = [...new Set(items.links)];
  
  return items;
}

// Format date range for display
function formatDateRange(start, end) {
  const opts = { day: 'numeric', month: 'short' };
  return `${start.toLocaleDateString('en-GB', opts)} - ${end.toLocaleDateString('en-GB', opts)}`;
}

// Commands
const commands = {
  scan: (args, memoryDir) => {
    const weeksAgo = parseInt(args[0]) || 0;
    const { monday, sunday } = getWeekBounds(weeksAgo);
    
    console.log(`\n📅 Week: ${formatDateRange(monday, sunday)}`);
    console.log(`📁 Memory: ${memoryDir || '(not found)'}\n`);
    
    if (!memoryDir) {
      console.log('No memory directory found. Set MEMORY_DIR or create ./memory');
      return;
    }
    
    const files = getFilesInRange(memoryDir, monday, sunday);
    
    if (files.length === 0) {
      console.log('No journal entries found for this week.');
      return;
    }
    
    console.log(`Found ${files.length} file(s):\n`);
    
    const allItems = {
      headings: [],
      bullets: [],
      done: [],
      links: [],
    };
    
    for (const file of files) {
      console.log(`━━━ ${file.filename} ━━━`);
      const content = fs.readFileSync(file.path, 'utf8');
      const items = extractItems(content);
      
      // Show summary for this day
      if (items.headings.length) {
        console.log('Topics:', items.headings.slice(0, 5).join(', '));
      }
      if (items.done.length) {
        console.log(`Completed: ${items.done.length} item(s)`);
      }
      console.log(`Bullets: ${items.bullets.length} | Links: ${items.links.length}`);
      console.log('');
      
      // Aggregate
      allItems.headings.push(...items.headings);
      allItems.bullets.push(...items.bullets);
      allItems.done.push(...items.done);
      allItems.links.push(...items.links);
    }
    
    // Dedupe
    allItems.links = [...new Set(allItems.links)];
    
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('WEEK TOTALS');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`Journal entries: ${files.length}`);
    console.log(`Topics:          ${allItems.headings.length}`);
    console.log(`Bullet points:   ${allItems.bullets.length}`);
    console.log(`Completed items: ${allItems.done.length}`);
    console.log(`Links/refs:      ${allItems.links.length}`);
    console.log('');
  },
  
  summary: (args, memoryDir) => {
    const weeksAgo = parseInt(args[0]) || 0;
    const { monday, sunday } = getWeekBounds(weeksAgo);
    
    if (!memoryDir) {
      console.log('No memory directory found.');
      return;
    }
    
    const files = getFilesInRange(memoryDir, monday, sunday);
    
    if (files.length === 0) {
      console.log('No journal entries found for this week.');
      return;
    }
    
    const allItems = {
      headings: [],
      done: [],
      links: [],
    };
    
    for (const file of files) {
      const content = fs.readFileSync(file.path, 'utf8');
      const items = extractItems(content);
      allItems.headings.push(...items.headings);
      allItems.done.push(...items.done);
      allItems.links.push(...items.links);
    }
    
    // Generate markdown summary
    let md = `# Weekly Review\n\n`;
    md += `**Week of:** ${formatDateRange(monday, sunday)}\n\n`;
    md += `---\n\n`;
    
    if (allItems.done.length) {
      md += `## ✅ Completed\n\n`;
      // Dedupe and limit
      const uniqueDone = [...new Set(allItems.done)].slice(0, 20);
      uniqueDone.forEach(item => {
        md += `- ${item}\n`;
      });
      md += `\n`;
    }
    
    if (allItems.headings.length) {
      md += `## 📋 Topics Covered\n\n`;
      const uniqueTopics = [...new Set(allItems.headings)].slice(0, 15);
      uniqueTopics.forEach(topic => {
        md += `- ${topic}\n`;
      });
      md += `\n`;
    }
    
    if (allItems.links.length) {
      md += `## 🔗 Links\n\n`;
      const uniqueLinks = [...new Set(allItems.links)].slice(0, 10);
      uniqueLinks.forEach(link => {
        md += `- ${link}\n`;
      });
      md += `\n`;
    }
    
    md += `---\n\n`;
    md += `*Generated from ${files.length} journal entries*\n`;
    
    console.log(md);
  },
  
  done: (args, memoryDir) => {
    const weeksAgo = parseInt(args[0]) || 0;
    const { monday, sunday } = getWeekBounds(weeksAgo);
    
    if (!memoryDir) {
      console.log('No memory directory found.');
      return;
    }
    
    const files = getFilesInRange(memoryDir, monday, sunday);
    const allDone = [];
    
    for (const file of files) {
      const content = fs.readFileSync(file.path, 'utf8');
      const items = extractItems(content);
      items.done.forEach(d => {
        allDone.push({ date: file.date, item: d });
      });
    }
    
    if (allDone.length === 0) {
      console.log('No completed items found for this week.');
      return;
    }
    
    console.log(`\n✅ COMPLETED THIS WEEK (${formatDateRange(monday, sunday)})\n`);
    
    let currentDate = null;
    for (const entry of allDone) {
      const dateStr = entry.date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
      if (dateStr !== currentDate) {
        console.log(`\n${dateStr}:`);
        currentDate = dateStr;
      }
      console.log(`  - ${entry.item}`);
    }
    console.log('');
  },
  
  today: (args, memoryDir) => {
    if (!memoryDir) {
      console.log('No memory directory found.');
      return;
    }
    
    const today = new Date();
    const filename = today.toISOString().split('T')[0] + '.md';
    const filepath = path.join(memoryDir, filename);
    
    if (!fs.existsSync(filepath)) {
      console.log(`No entry for today (${filename})`);
      return;
    }
    
    const content = fs.readFileSync(filepath, 'utf8');
    console.log(`\n📅 ${filename}\n`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(content);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  },
  
  help: () => {
    console.log(`
Weekly Review - Generate summaries from journal/memory files

Commands:
  wr scan [weeksAgo]     Scan week's entries (0 = this week, 1 = last week)
  wr summary [weeksAgo]  Generate markdown summary of the week
  wr done [weeksAgo]     List completed items by day
  wr today               Show today's entry

Environment:
  MEMORY_DIR             Override memory directory path

Default memory directories (first found):
  ~/.openclaw/workspace/memory
  ~/memory
  ./memory

Expected file format:
  YYYY-MM-DD.md (e.g., 2026-01-30.md)

Examples:
  wr scan              # This week
  wr scan 1            # Last week
  wr summary           # Generate markdown summary
  wr done              # List what got done
  wr today             # Show today's journal
`);
  },
};

// Main
const args = process.argv.slice(2);
const cmd = args[0]?.toLowerCase() || 'scan';
const memoryDir = getMemoryDir();

if (commands[cmd]) {
  commands[cmd](args.slice(1), memoryDir);
} else {
  console.log(`Unknown command: ${cmd}`);
  commands.help();
}
