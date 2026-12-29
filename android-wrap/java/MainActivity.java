package id.jardmammoth.blockbench;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle b) {
        registerPlugin(Perangkat.class);
        super.onCreate(b);
    }
}
