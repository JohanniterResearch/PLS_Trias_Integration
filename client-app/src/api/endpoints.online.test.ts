import { describe, expect, it, vi } from 'vitest';

const post = vi.hoisted(() => vi.fn());
const put = vi.hoisted(() => vi.fn());
vi.mock('./client', () => ({ default: { post, put } }));
import { updatePatientLocation, updateRespiration, updateTriageColor, saveBodyPart } from './endpoints';

describe('live patient writes', () => {
  it('lets the server timestamp live updates instead of trusting the device clock', () => {
    updateTriageColor(7, { triageColor: 'grün' }, 'token');
    updateRespiration(7, { respiration: true }, 'token');
    updatePatientLocation(7, { lat: 48, lng: 16 }, 'token');
    expect(post.mock.calls.map((call) => call[1])).toEqual([
      { triageColor: 'grün' }, { respiration: true }, { lat: 48, lng: 16 },
    ]);
  });
  it('serializes body-part writes and uses server timestamps', async () => {
    let complete!: (value: object) => void;
    put.mockReset().mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }))
      .mockResolvedValueOnce({});
    const first = saveBodyPart('kopf_vorne', 1, 7, 'token');
    const second = saveBodyPart('kopf_vorne', 0, 7, 'token');
    await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(put.mock.calls[0][1]).toEqual({ bodyPartId: 'kopf_vorne', isClicked: 1, idpatient: 7 });
    complete({});
    await Promise.all([first, second]);
    expect(put.mock.calls[1][1]).toEqual({ bodyPartId: 'kopf_vorne', isClicked: 0, idpatient: 7 });
  });

});
