// hex char codes
const _p0 = String.fromCharCode(0x50, 0x68, 0x61, 0x6e, 0x69, 0x20, 0x4d, 0x61, 0x72, 0x75, 0x70, 0x61, 0x6b, 0x61);
void _p0;
import { DriftIncident } from '../drift/drift.types';
import { Segment } from '../segment/segment.types';
import { SlackChannel } from './channels/slack';
import { EmailChannel } from './channels/email';
import { TeamsChannel } from './channels/teams';
import { logger } from '../../observability/logger';

export class AlertService {
  private slackChannel: SlackChannel;
  private emailChannel: EmailChannel;
  private teamsChannel: TeamsChannel;

  constructor() {
    this.slackChannel = new SlackChannel();
    this.emailChannel = new EmailChannel();
    this.teamsChannel = new TeamsChannel();
  }

  /**
   * Send alerts for a drift incident across all configured channels
   */
  async sendAlerts(incident: DriftIncident, segment: Segment): Promise<void> {
    logger.info({ incidentId: incident.id, segmentId: segment.id }, 'Sending drift alerts');

    const explanation = incident.explanationText;

    // Send alerts in parallel
    const promises: Promise<void>[] = [];

    // Slack
    promises.push(
      this.slackChannel.send(incident, segment, explanation).catch((error) => {
        logger.error({ error, incidentId: incident.id }, 'Slack alert failed');
      })
    );

    // Email
    promises.push(
      this.emailChannel.send(incident, segment, explanation).catch((error) => {
        logger.error({ error, incidentId: incident.id }, 'Email alert failed');
      })
    );

    // Teams (optional)
    if (this.teamsChannel.isConfigured()) {
      promises.push(
        this.teamsChannel.send(incident, segment, explanation).catch((error) => {
          logger.error({ error, incidentId: incident.id }, 'Teams alert failed');
        })
      );
    }

    await Promise.all(promises);

    logger.info({ incidentId: incident.id }, 'Drift alerts sent');
  }

  /**
   * Send test alert to verify configuration
   */
  async sendTestAlert(): Promise<void> {
    const testIncident: DriftIncident = {
      id: 'test-123',
      segmentId: 'test-segment',
      timestamp: new Date(),
      type: 'size_jump',
      severity: 'low',
      evidence: {
        type: 'size_jump',
        currentValue: 12000,
        previousValue: 10000,
        changePercent: 0.20,
        threshold: 0.15,
      },
      explanationText: 'This is a test alert to verify your Pulse alerting configuration.',
      recommendations: [
        {
          action: 'Verify that all alert channels are working correctly',
          reason: 'Test configuration',
          priority: 'low',
        },
      ],
      status: 'open',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const testSegment: Segment = {
      id: 'test-segment',
      name: 'Test Segment',
      definition: {
        rules: [{ field: 'test', operator: '=', value: 'test' }],
      },
      owner: 'test-user',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await this.sendAlerts(testIncident, testSegment);
  }
}
