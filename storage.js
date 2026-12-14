// Some browsers block storage in private modes. Reading or saving then fails
// quietly so the game still works, it just won't remember anything.
var Store = {
    get: function (key) {
        try {
            return localStorage.getItem(key);
        } catch (error) {
            return null;
        }
    },

    set: function (key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (error) {
            return;
        }
    }
};
