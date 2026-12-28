import { Text, View } from 'react-native';
import { formatHelperRequirements } from '../../customer/helperRequirements';
import { coordinatesForTask, type Task } from '../live';
import { InfoRow } from '../components/HeroUI';
import { ui } from '../components/LiveUI';
import { taskDuration, taskInstructions, taskSchedule } from './taskPresentation';

export function TaskRequirements({ task, compact = false }: { task: Task; compact?: boolean }) {
  const requirements = formatHelperRequirements(task.instructions);
  const instructions = taskInstructions(task.instructions);
  const stops = coordinatesForTask(task).length;
  const schedule = taskSchedule((task as Task & { scheduled_for?: string | null }).scheduled_for);
  return <View style={{ gap: 8 }}>
    {requirements ? <Text style={ui.copy}>{requirements}</Text> : !compact ? <InfoRow label="Helper requirements" value="Not provided" /> : null}
    {!compact && instructions ? <><Text style={ui.title}>Customer instructions</Text><Text style={ui.copy}>{instructions}</Text></> : null}
    {!compact && <InfoRow label="When" value={schedule} />}
    {!compact && !requirements && <InfoRow label="Estimated duration" value={taskDuration(task.estimated_duration_minutes)} />}
    {!compact && <InfoRow label="Locations" value={stops ? `${stops === 1 ? 'Single location' : 'Multiple locations'} · ${stops} ${stops === 1 ? 'stop' : 'stops'}` : 'Not provided'} />}
  </View>;
}
