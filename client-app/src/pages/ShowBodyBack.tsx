import { useState, useEffect, useRef } from 'react';
import BodyPart from '../components/BodyPartsBack';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { saveBodyPart, getBodyParts } from '../api/endpoints';

const ShowBodyBack = () => {
  const [bodyParts, setBodyParts] = useState<Record<string, number | boolean>>({});
  const requestVersions = useRef<Record<string, number>>({});
  const navigate = useNavigate();
  const location = useLocation();
  const staticPatientId = location.state?.patientId;
  const operationSceneId = location.state?.operationSceneId;
  const returnTo = location.state?.returnTo || '/TriagePage1';
  const triageResult = location.state?.triageResult;
  const { token } = useAuthStore();
  const [isLoading, setIsLoading] = useState(true);

  const handleBodyPartClick = async (id: string, isClicked: number | boolean) => {
    const version = (requestVersions.current[id] ?? 0) + 1;
    requestVersions.current[id] = version;
    setBodyParts((previous) => ({ ...previous, [id]: isClicked }));
    try {
      const { data } = await saveBodyPart(id, Number(isClicked), staticPatientId, token!);
      if (data?.rejectedChanges?.length && requestVersions.current[id] === version) {
        setBodyParts((previous) => ({ ...previous, [id]: data.isClicked }));
      }
    } catch (error) {
      console.error(`Error while saving body part ${id}`, error);
    }
  };

  useEffect(() => {
    const fetchInitialBodyParts = async () => {
      try {
        const { data } = await getBodyParts(staticPatientId, token!);
        setBodyParts(data || {});
      } catch (error) {
        console.error('Error fetching body parts', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchInitialBodyParts();
  }, [staticPatientId, token]);

  const goToShowBodyFront = () => {
    navigate('/ShowBodyFront', { state: { patientId: staticPatientId, operationSceneId, returnTo, triageResult } });
  };

  const goBackToTriage = () => {
    navigate(returnTo, { state: { patientId: staticPatientId, operationSceneId, triageResult } });
  };

  return (
    <div className="bodyparts-container">
      {isLoading ? (
        <p>Wird geladen …</p>
      ) : (
        <>
          <h2>Rückseite</h2>
          <svg
            className="body-svg"
            viewBox="0 0 103 202"
            width="100%"
            height="100%"
            preserveAspectRatio="xMidYMid meet"
            version="1.1"
            xmlns="http://www.w3.org/2000/svg"
          >
            <g className="first-layer">
              {Object.entries(bodyParts).map(([part, clicked]) => (
                <BodyPart
                  key={part}
                  id={part}
                  onClick={handleBodyPartClick}
                  initialClickedState={clicked || false}
                />
              ))}
            </g>
          </svg>
          <div className="bodyparts-actions">
            <button className="bodyparts-button" onClick={goBackToTriage}>Zurück zur Triage</button>
            <button className="bodyparts-button" onClick={goToShowBodyFront}>Vorderseite anzeigen</button>
          </div>
        </>
      )}
    </div>
  );
};

export default ShowBodyBack;
