import assert from 'node:assert/strict';
import {reminderCounts} from '../supabase/functions/native-daily-reminders/reminder-counts.ts';
const data={ecourtCases:[{date_next_list:'2026-12-21'},{date_next_list:'2026-12-22'},{date_next_list:'2026-12-21',date_of_decision:'2026-12-20'},{date_next_list:'2026-12-21',date_of_decision:'0000-00-00'}],legalWorkspaceV1:{planner:[{date:'2026-12-21',status:'Pending'},{date:'2026-12-20',status:'Completed'},{date:'2026-12-25',status:'Pending'}]},staffManagement:{tasks:[{due:'2026-12-20',status:'Pending'},{due:'2026-12-21',status:'Completed'}]}};
assert.deepEqual(reminderCounts(data,Date.parse('2026-12-20T18:30:00Z')),{day:'2026-12-21',hearings:2,tomorrow:1,pending:3,due:2});console.log('Daily IST case/task counts PASS');
