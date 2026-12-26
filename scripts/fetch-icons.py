"""Keep the original repository command available."""
from pathlib import Path
import runpy

script = Path(__file__).resolve().parents[1] / ".agents/skills/priconne-master/scripts/fetch-icons.py"
runpy.run_path(str(script), run_name="__main__")
