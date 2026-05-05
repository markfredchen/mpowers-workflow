#!/usr/bin/env node

import { Command } from 'commander';
import { registerInitCommand } from './init.js';
import { registerValidateCommand } from './validate.js';
import { registerStatusCommand } from './status.js';
import { registerNewCommand } from './new.js';
import { registerDoctorCommand } from './doctor.js';

const program = new Command();

program
  .name('mpowers')
  .description('AI Vibe Coding Workflow Framework — gate-controlled 4-phase workflow')
  .version('0.1.0');

registerInitCommand(program);
registerValidateCommand(program);
registerStatusCommand(program);
registerNewCommand(program);
registerDoctorCommand(program);

program.parse();
