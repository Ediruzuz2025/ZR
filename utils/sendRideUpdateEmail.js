import { app } from '../firebase/config';

export async function sendRideUpdateEmail(to, templateId, dynamic_template_data) {
  try {
    const res = await fetch('https://us-central1-skiptheride.cloudfunctions.net/sendRideUpdateEmail', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to,
        templateId,
        dynamic_template_data,
      }),
    });

    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Unknown error');
    return data;
  } catch (error) {
    console.error('Failed to send email:', error);
    throw error;
  }
}
